/** Everything shown on screen comes from the engine here. No typed-in results. */
import { buildWhatsApp, optimize } from '../src/engine';

const BUDGET = 5;
const plan = optimize({ primaryState: 'SGR', leaveBudget: BUDGET });
/** The plan on screen in public/app/partner.jpg, so the shared text matches it. */
export const MESSAGE = buildWhatsApp(optimize({ primaryState: 'SGR', partnerState: 'KTN', leaveBudget: BUDGET + 1 }), 'en');

export const SUMMARY = plan.summary;
export const DAYS = plan.days;
export const YEAR = DAYS[0].date.slice(0, 4);
export const BREAKS = [...plan.breaks].sort((a, b) => a.start.localeCompare(b.start));
if (BREAKS.length !== 5 || BREAKS.some((b) => b.leaveDates.length !== 1)) {
  throw new Error('The film is staged for 5 breaks of 1 leave day each; the engine returned something else.');
}
export const dayIndex = (date: string) => DAYS.findIndex((d) => d.date === date);
/** Index into DAYS of each recommended leave day. */
export const LEAVE = BREAKS.map((b) => dayIndex(b.leaveDates[0]));

/** Running totals after each break, starting from zero. */
export const TOTALS = BREAKS.reduce(
  (acc, b) => {
    const last = acc[acc.length - 1];
    return [...acc, { leave: last.leave + b.leaveDates.length, days: last.days + b.totalDays }];
  },
  [{ leave: 0, days: 0 }],
);

const name = (date: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...opts, timeZone: 'UTC' }).format(new Date(date));
const weekday = (d: string) => name(d, { weekday: 'long' });
export const month = (d: string) => name(d, { month: 'long' });

const FACTS: Record<string, string> = {
  year: YEAR,
  budget: String(BUDGET),
  total: String(SUMMARY.totalDaysOff),
  days1: String(BREAKS[0].totalDays),
  gapDay: weekday(BREAKS[0].leaveDates[0]),
  rayaDays: BREAKS[0].holidays.map((h) => weekday(h.date)).join(' and '),
  ...Object.fromEntries(BREAKS.map((b, i) => [`month${i + 1}`, month(b.start)])),
};
/** Replaces `{tokens}` in the caption copy. */
export const fill = (text: string) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => {
    if (!(key in FACTS)) throw new Error(`remotion/timings.json: unknown token {${key}}`);
    return FACTS[key];
  });
