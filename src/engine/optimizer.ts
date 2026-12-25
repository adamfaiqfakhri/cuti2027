import { DATES_2027, weekdayOf } from './dates';
import { holidaysFor, isWeekend } from './holidays';
import type { Break, DayStatus, Holiday, ISODate, Plan, PlanInput, StateCode } from './types';

/** One person's year, indexed by day of 2027. */
interface Person {
  weekend: boolean[];
  holidays: Holiday[][];
  leave: boolean[];
}

/** Inclusive day indexes. */
interface Run {
  start: number;
  end: number;
}

const isOff = (p: Person, d: number): boolean => p.weekend[d] || p.holidays[d].length > 0 || p.leave[d];
const countLeave = (p: Person): number => p.leave.filter(Boolean).length;

function personFor(state: StateCode, includeTentative: boolean, pinned: Set<ISODate>): Person {
  const all = holidaysFor(state, includeTentative);
  const weekend = DATES_2027.map((date) => isWeekend(date, state));
  const holidays = DATES_2027.map((date) => all.filter((h) => h.date === date));
  const leave = DATES_2027.map((date, d) => pinned.has(date) && !weekend[d] && holidays[d].length === 0);
  return { weekend, holidays, leave };
}

function sharedOffRuns(people: Person[]): Run[] {
  const runs: Run[] = [];
  for (let d = 0; d < DATES_2027.length; d++) {
    if (!people.every((p) => isOff(p, d))) continue;
    const last = runs.at(-1);
    if (last?.end === d - 1) last.end = d;
    else runs.push({ start: d, end: d });
  }
  return runs;
}

const hasLeave = (people: Person[], { start, end }: Run): boolean =>
  people.some((p) => p.leave.slice(start, end + 1).includes(true));

/**
 * Picks the bridges between shared off runs that give the most days off, and marks them as leave.
 * best[i][a, b] is the best score from run i onwards with a and b leave days left, so it is exact.
 */
function addBestLeave(people: Person[], budgets: number[], minLength: number, excluded: Set<ISODate>): void {
  const runs = sharedOffRuns(people);
  // Days the pins already won are not credited to a bridge that absorbs them.
  const pinnedLength = runs.map((r) => (hasLeave(people, r) ? r.end - r.start + 1 : 0));
  const [budgetA, budgetB = 0] = budgets;
  const width = budgetB + 1;
  const size = (budgetA + 1) * width;
  const best = Array.from({ length: runs.length + 1 }, () => new Int32Array(size));
  const choice = runs.map(() => new Int16Array(size).fill(-1));

  const costs = (from: Run, to: Run): number[] =>
    people.map((p) => {
      let working = 0;
      for (let d = from.end + 1; d < to.start; d++) if (!isOff(p, d)) working++;
      return working;
    });
  const refused = (from: Run, to: Run): boolean =>
    DATES_2027.slice(from.end + 1, to.start).some((date) => excluded.has(date));

  for (let i = runs.length - 1; i >= 0; i--) {
    best[i].fill(-1);
    let a = 0;
    let b = 0;
    let alreadyWon = pinnedLength[i];
    for (let j = i + 1; j < runs.length; j++) {
      // Every day between two shared runs has someone working, so one refused day blocks the bridge.
      if (refused(runs[j - 1], runs[j])) break;
      const [gapA, gapB = 0] = costs(runs[j - 1], runs[j]);
      a += gapA;
      b += gapB;
      alreadyWon += pinnedLength[j];
      if (a > budgetA || b > budgetB) break;
      const length = runs[j].end - runs[i].start + 1;
      if (length < minLength) continue;
      // Days off decide; total leave (at most 40) only breaks ties.
      const score = (length - alreadyWon) * 100 - a - b;
      for (let x = a; x <= budgetA; x++) {
        for (let y = b; y <= budgetB; y++) {
          const total = score + best[j + 1][(x - a) * width + y - b];
          if (total > best[i][x * width + y]) {
            best[i][x * width + y] = total;
            choice[i][x * width + y] = j;
          }
        }
      }
    }
    for (let k = 0; k < size; k++) {
      if (best[i + 1][k] > best[i][k]) {
        best[i][k] = best[i + 1][k];
        choice[i][k] = -1;
      }
    }
  }

  let a = budgetA;
  let b = budgetB;
  for (let i = 0; i < runs.length; i++) {
    const last = choice[i][a * width + b];
    if (last < 0) continue;
    for (; i < last; i++) {
      const [gapA, gapB = 0] = costs(runs[i], runs[i + 1]);
      a -= gapA;
      b -= gapB;
      for (let d = runs[i].end + 1; d < runs[i + 1].start; d++) {
        for (const p of people) if (!isOff(p, d)) p.leave[d] = true;
      }
    }
  }
}

export function optimize(input: PlanInput): Plan {
  const { primaryState, partnerState, minStreakLength = 4, includeTentative = true } = input;
  const leaveBudget = Math.min(20, Math.max(0, Math.trunc(input.leaveBudget) || 0));
  const pinned = new Set(input.pinned);

  const primary = personFor(primaryState, includeTentative, pinned);
  const partner = partnerState && personFor(partnerState, includeTentative, pinned);
  const people = partner ? [primary, partner] : [primary];

  const remaining = people.map((p) => leaveBudget - countLeave(p));
  addBestLeave(people, remaining.map((n) => Math.max(0, n)), minStreakLength, new Set(input.excluded));

  const runs = sharedOffRuns(people).filter((r) => hasLeave(people, r));
  const days = DATES_2027.map((date, d): DayStatus => {
    const partnerNaturallyOff = !!partner && (partner.weekend[d] || partner.holidays[d].length > 0);
    return {
      date,
      weekday: weekdayOf(date),
      weekend: primary.weekend[d],
      holidays: primary.holidays[d],
      partnerWeekend: partner?.weekend[d] ?? false,
      partnerHolidays: partner?.holidays[d] ?? [],
      leave: primary.leave[d],
      partnerLeave: partner?.leave[d] ?? false,
      pinned: pinned.has(date),
      overlap: partnerNaturallyOff && (primary.weekend[d] || primary.holidays[d].length > 0),
      inBreak: runs.some((r) => r.start <= d && d <= r.end),
    };
  });

  const breaks = runs
    .map(({ start, end }): Break => {
      const slice = days.slice(start, end + 1);
      const leaveDates = slice.filter((d) => d.leave).map((d) => d.date);
      const partnerLeaveDates = slice.filter((d) => d.partnerLeave).map((d) => d.date);
      const holidays = slice.flatMap((d) => [...d.holidays, ...d.partnerHolidays]);
      return {
        rank: 0,
        start: slice[0].date,
        end: slice[slice.length - 1].date,
        totalDays: slice.length,
        leaveDates,
        partnerLeaveDates,
        roi: slice.length / Math.max(leaveDates.length, partnerLeaveDates.length),
        days: slice,
        holidays: [...new Map(holidays.map((h) => [h.date + h.en, h])).values()],
        tentative: people.some((p) =>
          p.holidays
            .slice(start, end + 1)
            .some((hs, k) => !p.weekend[start + k] && hs.length > 0 && hs.every((h) => h.tentative)),
        ),
      };
    })
    .sort((x, y) => y.roi - x.roi || y.totalDays - x.totalDays || x.start.localeCompare(y.start))
    .map((b, i) => ({ ...b, rank: i + 1 }));

  const leaveUsed = countLeave(primary);
  const partnerLeaveUsed = partner ? countLeave(partner) : 0;
  const totalDaysOff = breaks.reduce((sum, b) => sum + b.totalDays, 0);
  return {
    input: { ...input, leaveBudget },
    breaks,
    days,
    summary: {
      leaveUsed,
      partnerLeaveUsed,
      totalDaysOff,
      multiplier: totalDaysOff / Math.max(leaveUsed, partnerLeaveUsed, 1),
      longestStreak: Math.max(0, ...breaks.map((b) => b.totalDays)),
      overlapDays: days.filter((d) => d.overlap).length,
      overBudget: remaining.some((n) => n < 0),
    },
  };
}
