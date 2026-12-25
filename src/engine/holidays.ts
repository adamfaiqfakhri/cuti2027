import data from '../../config/malaysia_2027_holidays.json';
import { addDays, weekdayOf } from './dates';
import type { Holiday, ISODate, StateCode, StateInfo } from './types';

export const STATES = data.states as StateInfo[];

export const stateInfo = (code: StateCode): StateInfo => {
  const info = STATES.find((s) => s.code === code);
  if (!info) throw new Error(`Unknown state: ${code}`);
  return info;
};

export function isWeekend(date: ISODate, state: StateCode): boolean {
  const day = weekdayOf(date);
  return day === 6 || day === (stateInfo(state).weekend === 'fri-sat' ? 5 : 0);
}

/** One state's holidays by date. Replacement days are worked out from the weekly rest day. */
export function holidaysFor(state: StateCode, includeTentative = true): Holiday[] {
  const restDay = stateInfo(state).weekend === 'fri-sat' ? 5 : 0;
  const listed: Holiday[] = data.holidays
    .filter((h) => h.states === 'all' || h.states.includes(state))
    .map(({ date, en, bm, tentative }) => ({ date, en, bm, tentative, replacement: false }));
  if (!includeTentative) return listed.filter((h) => !h.tentative);

  const taken = new Set(listed.map((h) => h.date));
  const replacements: Holiday[] = [];
  for (const h of listed) {
    if (weekdayOf(h.date) !== restDay) continue;
    if (data.noReplacement.some((x) => x.state === state && x.date === h.date)) continue;
    let date = addDays(h.date, 1);
    while (taken.has(date)) date = addDays(date, 1);
    taken.add(date);
    replacements.push({
      date,
      en: `${h.en} (replacement)`,
      bm: `Cuti ganti ${h.bm}`,
      tentative: true,
      replacement: true,
    });
  }
  return [...listed, ...replacements].sort((a, b) => a.date.localeCompare(b.date));
}
