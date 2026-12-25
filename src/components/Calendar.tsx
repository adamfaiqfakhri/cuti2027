import { useMemo, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import type { DayStatus, Holiday, ISODate, Lang, Plan, StateInfo } from '../engine';
import { flushSync } from 'react-dom';
import { dayClass } from './day';
import { fmt, holidayNames, type T } from './i18n';

interface Props {
  plan: Plan;
  primary: StateInfo;
  partner?: StateInfo;
  changed: boolean;
  onToggle: (day: DayStatus) => void;
  onReset: () => void;
  lang: Lang;
  t: T;
}

/** Nobody works that day, so there is no leave to take. */
export const allOff = (d: DayStatus, dual: boolean) =>
  dual ? d.overlap : d.weekend || d.holidays.length > 0;

export function Calendar({ plan, primary, partner, changed, onToggle, onReset, lang, t }: Props) {
  const dual = !!partner;
  // One tab stop for the whole year; arrow keys move it.
  const [cursor, setCursor] = useState<ISODate>('2027-01-01');
  const [shown, setShown] = useState<ISODate>();
  // Phones show the whole year small; tapping a month opens it at full width.
  const [open, setOpen] = useState<number>();

  function openMonth(month: number | undefined) {
    const from = open;
    flushSync(() => {
      setOpen(month);
      setShown(undefined);
    });
    // The control just used is gone, so hand focus to its counterpart.
    if (month === undefined) document.getElementById(`month-${from}`)?.focus();
    else if (from === undefined) document.getElementById('year')?.focus();
  }

  const person = (weekend: boolean, holidays: Holiday[], leave: boolean) =>
    [holidayNames(holidays, lang, t), weekend && t.weekend, leave && t.leavePerson].filter(Boolean).join(', ') || t.working;

  function describe(d: DayStatus) {
    const taken = d.leave || d.partnerLeave;
    const state = taken ? t.leavePerson : dual ? '' : person(d.weekend, d.holidays, false);
    const people = partner
      ? `${primary[lang]}: ${person(d.weekend, d.holidays, d.leave)}. ${partner[lang]}: ${person(d.partnerWeekend, d.partnerHolidays, d.partnerLeave)}`
      : '';
    const action = taken ? t.actRemove : allOff(d, dual) ? '' : t.actAdd;
    return { what: [state, people].filter(Boolean).join('. '), action };
  }

  const dateAt = (e: SyntheticEvent) => (e.target as HTMLElement).closest<HTMLElement>('[data-date]')?.dataset.date;
  const show = (e: SyntheticEvent) => {
    const date = dateAt(e);
    if (date) setShown(date);
  };

  function onKeyDown(e: KeyboardEvent) {
    const from = dateAt(e);
    if (!from) return;
    const i = plan.days.findIndex((d) => d.date === from);
    const [month, dom] = [+from.slice(5, 7), +from.slice(8)];
    // Same day next/previous month, clamped to that month's length.
    const inMonth = (m: number) => {
      const days = plan.days.filter((d) => +d.date.slice(5, 7) === m);
      return days.length ? plan.days.indexOf(days[Math.min(dom, days.length) - 1]) : i;
    };
    const to = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      ArrowUp: i - 7,
      ArrowDown: i + 7,
      Home: i - plan.days[i].weekday,
      End: i + 6 - plan.days[i].weekday,
      PageUp: inMonth(month - 1),
      PageDown: inMonth(month + 1),
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const target = plan.days[Math.max(0, Math.min(364, to))].date;
    if (open !== undefined) flushSync(() => setOpen(+target.slice(5, 7) - 1));
    e.currentTarget.querySelector<HTMLElement>(`[data-date="${target}"]`)?.focus();
  }

  // Hovering only changes the detail line, so keep the 365 cells out of that render.
  const months = useMemo(
    () =>
      t.months.map((name, m) => {
        const days = plan.days.filter((d) => +d.date.slice(5, 7) === m + 1);
        return (
          <div
            key={name}
            role="group"
            aria-label={`${name} 2027`}
            className={`relative ${open === undefined ? 'max-sm:rounded-md max-sm:active:bg-panel' : open === m ? '' : 'max-sm:hidden'}`}
          >
            <h3 className={`mb-1 px-1 font-semibold sm:text-lg ${open === undefined ? '' : 'max-sm:mt-2 max-sm:text-xl'}`}>
              <span className={open === undefined ? 'max-sm:hidden' : ''}>{name}</span>
              {open === undefined && (
                <button type="button" id={`month-${m}`} onClick={() => openMonth(m)} className="after:absolute after:inset-0 after:z-10 sm:hidden">
                  {t.mon[m]}
                </button>
              )}
            </h3>
            <div className="grid grid-cols-7 sm:gap-y-0.5">
              {t.wdLetter.map((w, i) => (
                <span key={i} aria-hidden className={`pb-1 text-center text-sm text-dim ${open === undefined ? 'max-sm:hidden' : ''}`}>
                  {w}
                </span>
              ))}
              {days.map((d, i) => {
                const { what, action } = describe(d);
                const prev = plan.days[plan.days.indexOf(d) - 1];
                const next = plan.days[plan.days.indexOf(d) + 1];
                return (
                  <div
                    key={d.date}
                    style={i === 0 ? { gridColumnStart: d.weekday + 1 } : undefined}
                    className={`px-px ${
                      d.inBreak
                        ? `bg-raised ${prev?.inBreak ? '' : 'rounded-l'} ${next?.inBreak ? '' : 'rounded-r'}`
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      data-date={d.date}
                      tabIndex={d.date === cursor ? 0 : -1}
                      aria-disabled={!action || undefined}
                      aria-label={[fmt(d.date, t), what, action].filter(Boolean).join('. ')}
                      onFocus={() => setCursor(d.date)}
                      onClick={() => action && onToggle(d)}
                      className={`${dayClass(d)} w-full ${open === undefined ? 'max-sm:h-5 max-sm:rounded-[3px] max-sm:p-0 max-sm:text-[0.6875rem] max-sm:before:hidden max-sm:after:hidden' : 'max-sm:h-12'} sm:h-8 lg:h-7 ${
                        action ? 'hover:outline-2 hover:outline-ink' : 'cursor-default'
                      } focus-visible:z-10`}
                    >
                      {i + 1}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, cursor, lang, onToggle, open],
  );

  const day = plan.days.find((d) => d.date === shown);
  const detail = day && describe(day);
  const cell = 'day size-7 shrink-0 text-sm';
  const legend: [string, string][] = [
    ['bg-leave font-bold text-bg', t.lgLeave],
    ['bg-holiday font-semibold text-bg mark-dot', t.lgHoliday],
    ['bg-holiday font-semibold text-bg mark-hollow', t.lgTentative],
    ['text-dim', t.lgWeekend],
    ...(partner
      ? ([
          ['text-dim mark-bar', t.lgShared],
          ['bg-overlap font-semibold text-bg mark-dot', t.lgSharedHoliday],
          ['ring-2 ring-inset ring-leave', t.lgPartner(partner[lang])],
        ] as [string, string][])
      : []),
  ];

  return (
    <section aria-labelledby="cal-h">
      <h2 id="cal-h" className="sr-only">
        {t.calendar}
      </h2>
      <p id="cal-hint" className="sr-only">
        {t.hint} {t.hintKeys}
      </p>
      <div>
        <div className="sticky top-0 z-20 -mx-1 flex min-h-14 items-center gap-3 bg-bg px-1 py-1">
          {open !== undefined && (
            <div className="flex gap-1 sm:hidden">
              <button type="button" id="year" aria-label={t.year} onClick={() => openMonth(undefined)} className="control">
                2027
              </button>
              <button type="button" aria-label={t.prev} disabled={open === 0} onClick={() => openMonth(open - 1)} className="control px-0 w-12 text-xl">
                ‹
              </button>
              <button type="button" aria-label={t.next} disabled={open === 11} onClick={() => openMonth(open + 1)} className="control px-0 w-12 text-xl">
                ›
              </button>
            </div>
          )}
          <p className={`min-w-0 text-pretty ${open !== undefined ? 'max-sm:hidden' : ''}`}>
            {day && detail ? (
              <>
                <span className="mr-3 font-semibold whitespace-nowrap tabular-nums">{fmt(day.date, t)}</span>
                {detail.what}
                {detail.action && <span className="text-mute"> · {detail.action}</span>}
              </>
            ) : (
              <span className="text-mute">
                <span className="sm:hidden">{t.hintMonth}</span>
                <span className="max-sm:hidden">{t.hint}</span>
              </span>
            )}
          </p>
          {changed && (
            <button type="button" onClick={onReset} className="control ml-auto shrink-0">
              {t.reset}
            </button>
          )}
        </div>
        <div
          role="group"
          aria-labelledby="cal-h"
          aria-describedby="cal-hint"
          onPointerOver={show}
          onFocus={show}
          onClick={show}
          onKeyDown={onKeyDown}
          className={`-mx-1 grid gap-x-3 gap-y-3 sm:grid-cols-2 sm:gap-x-6 sm:gap-y-5 md:grid-cols-3 xl:grid-cols-4 ${open === undefined ? 'grid-cols-3' : ''}`}
        >
          {months}
        </div>
        {/* On a phone the day's details sit under the open month, where the thumb is. */}
        {open !== undefined && (
          <p className="mt-3 min-h-18 text-pretty sm:hidden">
            {day && detail ? (
              <>
                <span className="mr-3 font-semibold whitespace-nowrap tabular-nums">{fmt(day.date, t)}</span>
                {detail.what}
              </>
            ) : (
              <span className="text-mute">{t.hint}</span>
            )}
          </p>
        )}
        <ul aria-label={t.legend} className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-mute">
          {legend.map(([cls, label]) => (
            <li key={label} className="flex items-center gap-2">
              <span aria-hidden className={`${cell} ${cls}`}>
                8
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
