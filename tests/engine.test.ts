import { describe, expect, it } from 'vitest';
import {
  STATES,
  buildIcs,
  buildWhatsApp,
  holidaysFor,
  isWeekend,
  optimize,
  type ISODate,
  type Plan,
  type PlanInput,
  type StateCode,
} from '../src/engine';

const iso = (d: number): ISODate => new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10);
const YEAR = Array.from({ length: 365 }, (_, d) => iso(d));
const naturallyOff = (state: StateCode): Set<ISODate> => {
  const holidays = new Set(holidaysFor(state).map((h) => h.date));
  return new Set(YEAR.filter((d) => isWeekend(d, state) || holidays.has(d)));
};
const replacements = (state: StateCode) => holidaysFor(state).filter((h) => h.replacement).map((h) => h.date);
const ranges = (plan: Plan) => plan.breaks.map((b) => `${b.start}..${b.end}`).sort();
const day = (plan: Plan, date: ISODate) => plan.days.find((d) => d.date === date)!;

describe('holidays', () => {
  it('knows 16 states and their weekends', () => {
    expect(STATES).toHaveLength(16);
    for (const s of ['KDH', 'KTN', 'TRG'] as const) {
      expect([12, 13, 14].map((d) => isWeekend(`2027-03-${d}`, s))).toEqual([true, true, false]);
    }
    expect([12, 13, 14].map((d) => isWeekend(`2027-03-${d}`, 'JHR'))).toEqual([false, true, true]);
  });

  it('moves rest-day holidays to the next free day', () => {
    expect(replacements('SGR')).toEqual(['2027-02-08', '2027-06-08', '2027-08-16']);
    expect(replacements('JHR')).toEqual(['2027-02-09', '2027-06-08', '2027-07-12', '2027-08-16']);
    expect(replacements('SBH')).toEqual(['2027-02-08', '2027-06-01', '2027-06-08', '2027-08-16']);
    expect(replacements('LBN')).toEqual(replacements('SBH'));
    expect(replacements('SWK')).toEqual(['2027-02-08', '2027-08-16']);
    for (const s of ['NSN', 'PLS'] as const) expect(replacements(s)).toContain('2027-12-27');
    for (const s of ['KDH', 'KTN', 'TRG'] as const) expect(replacements(s)).toEqual([]);
  });

  it('gives no replacement for a Saturday holiday', () => {
    // 1 May and 25 December 2027 are Saturdays.
    for (const { code } of STATES) {
      expect(replacements(code)).not.toContain('2027-05-03');
      expect(holidaysFor(code).some((h) => h.replacement && /Labour|Christmas/.test(h.en))).toBe(false);
    }
  });

  it('drops tentative dates and replacements on request', () => {
    for (const { code } of STATES) {
      expect(holidaysFor(code, false).some((h) => h.tentative || h.replacement)).toBe(false);
    }
    const plan = optimize({ primaryState: 'SGR', leaveBudget: 5, includeTentative: false });
    expect(day(plan, '2027-03-10').holidays).toEqual([]);
    expect(plan.breaks.some((b) => b.tentative)).toBe(false);
  });
});

describe('single state', () => {
  it('turns 12 March into five days off', () => {
    const { breaks, summary } = optimize({ primaryState: 'SGR', leaveBudget: 1 });
    expect(breaks).toHaveLength(1);
    expect(breaks[0]).toMatchObject({
      rank: 1, start: '2027-03-10', end: '2027-03-14', totalDays: 5, leaveDates: ['2027-03-12'], roi: 5, tentative: true,
    });
    expect(summary).toMatchObject({ leaveUsed: 1, totalDaysOff: 5, multiplier: 5 });
  });

  it('turns five leave days into 21 days off', () => {
    const plan = optimize({ primaryState: 'SGR', leaveBudget: 5 });
    expect(ranges(plan)).toEqual([
      '2027-03-10..2027-03-14',
      '2027-05-20..2027-05-23',
      '2027-08-28..2027-08-31',
      '2027-09-16..2027-09-19',
      '2027-10-28..2027-10-31',
    ]);
    expect(plan.days.filter((d) => d.leave).map((d) => d.date)).toEqual([
      '2027-03-12', '2027-05-21', '2027-08-30', '2027-09-17', '2027-10-29',
    ]);
    expect(plan.summary).toMatchObject({ totalDaysOff: 21, multiplier: 4.2, longestStreak: 5, overlapDays: 0 });
  });

  it('handles a zero or invalid budget', () => {
    for (const leaveBudget of [0, -3, NaN]) {
      const plan = optimize({ primaryState: 'SGR', leaveBudget });
      expect(plan.breaks).toEqual([]);
      expect(plan.input.leaveBudget).toBe(0);
      expect(plan.summary).toMatchObject({ totalDaysOff: 0, multiplier: 0, longestStreak: 0 });
    }
    expect(optimize({ primaryState: 'SGR', leaveBudget: 99.5 }).input.leaveBudget).toBe(20);
  });

  it('spends the budget on pins first and never on excluded days', () => {
    const plan = optimize({
      primaryState: 'SGR', leaveBudget: 2, pinned: ['2027-07-07', '2027-07-10'], excluded: ['2027-03-12'],
    });
    // 10 July is a Saturday, so that pin is free.
    expect(plan.summary).toMatchObject({ leaveUsed: 2, overBudget: false });
    expect(ranges(plan)).toContain('2027-07-07..2027-07-07');
    expect(day(plan, '2027-03-12').leave).toBe(false);
    expect(plan.summary.totalDaysOff).toBe(5);

    const over = optimize({ primaryState: 'SGR', leaveBudget: 1, pinned: ['2027-07-07', '2027-07-08'] });
    expect(over.summary).toMatchObject({ leaveUsed: 2, overBudget: true, totalDaysOff: 2 });
  });
});

describe('dual state', () => {
  it.each([['SGR', 'SWK'], ['SGR', 'KTN']] as const)('%s + %s counts only days both are off', (a, b) => {
    const plan = optimize({ primaryState: a, partnerState: b, leaveBudget: 5 });
    const [offA, offB] = [naturallyOff(a), naturallyOff(b)];
    const shared = YEAR.filter((d) => offA.has(d) && offB.has(d));
    expect(plan.days.filter((d) => d.overlap).map((d) => d.date)).toEqual(shared);
    expect(plan.summary.overlapDays).toBe(shared.length);
  });

  it('does not count a day only one state has', () => {
    const sarawak = optimize({ primaryState: 'SGR', partnerState: 'SWK', leaveBudget: 5 });
    expect(day(sarawak, '2027-10-28').overlap).toBe(false);
    expect(day(sarawak, '2027-03-10').overlap).toBe(true);
    const kelantan = optimize({ primaryState: 'SGR', partnerState: 'KTN', leaveBudget: 5 });
    expect(day(kelantan, '2027-03-14').overlap).toBe(false);
    expect(day(kelantan, '2027-03-13').overlap).toBe(true);
  });

  it('applies a pin to whoever would be working', () => {
    const plan = optimize({ primaryState: 'SGR', partnerState: 'SWK', leaveBudget: 1, pinned: ['2027-10-28'] });
    expect(day(plan, '2027-10-28')).toMatchObject({ leave: false, partnerLeave: true, inBreak: true });
  });

  it('matches single mode when both people share a state', () => {
    const single = optimize({ primaryState: 'SGR', leaveBudget: 7 });
    const dual = optimize({ primaryState: 'SGR', partnerState: 'SGR', leaveBudget: 7 });
    expect(ranges(dual)).toEqual(ranges(single));
    expect(dual.summary.partnerLeaveUsed).toBe(single.summary.leaveUsed);
  });
});

/** Tries every set of leave days inside a window; the rest of the year is excluded. */
function bruteForce(input: PlanInput, from: ISODate, to: ISODate): { total: number; leave: number; excluded: ISODate[] } {
  const states = [input.primaryState, ...(input.partnerState ? [input.partnerState] : [])];
  const off = states.map(naturallyOff);
  const pinned = new Set(input.pinned);
  const cost = (d: ISODate) => off.map((o) => (o.has(d) ? 0 : 1));
  const base = YEAR.map((d) => pinned.has(d) || cost(d).every((c) => c === 0));
  const isPin = YEAR.map((d) => pinned.has(d) && cost(d).some((c) => c > 0));
  const open = YEAR.flatMap((d, i) => (d >= from && d <= to && !base[i] ? [i] : []));
  const excluded = YEAR.filter((_, i) => !base[i] && !open.includes(i));
  const budgets = off.map((o) => input.leaveBudget - YEAR.filter((d, i) => isPin[i] && !o.has(d)).length);
  let best = { total: -1, leave: 0 };

  for (let mask = 0; mask < 2 ** open.length; mask++) {
    const taken = new Set(open.filter((_, k) => mask & (1 << k)));
    const used = budgets.map((_, p) => [...taken].reduce((sum, i) => sum + cost(YEAR[i])[p], 0));
    if (used.some((u, p) => u > budgets[p])) continue;
    let total = 0;
    let valid = true;
    for (let i = 0; i < 365 && valid; i++) {
      const start = i;
      while (i < 365 && (base[i] || taken.has(i))) i++;
      if (i === start) continue;
      const run = Array.from({ length: i - start }, (_, k) => start + k);
      if (run.some((d) => taken.has(d))) {
        valid = base[start] && base[i - 1] && run.length >= (input.minStreakLength ?? 4);
        total += run.length;
      } else if (run.some((d) => isPin[d])) total += run.length;
    }
    const leave = used.reduce((x, y) => x + y, 0);
    if (valid && (total > best.total || (total === best.total && leave < best.leave))) best = { total, leave };
  }
  return { ...best, excluded };
}

describe('optimality', () => {
  const cases: [string, PlanInput, ISODate, ISODate][] = [
    ['SGR May', { primaryState: 'SGR', leaveBudget: 4 }, '2027-05-08', '2027-05-24'],
    ['SGR May, long streaks only', { primaryState: 'SGR', leaveBudget: 5, minStreakLength: 7 }, '2027-05-08', '2027-05-24'],
    ['KTN May', { primaryState: 'KTN', leaveBudget: 3 }, '2027-05-08', '2027-05-24'],
    ['SGR pins', { primaryState: 'SGR', leaveBudget: 4, pinned: ['2027-05-12', '2027-05-18'] }, '2027-05-08', '2027-05-26'],
    ['SGR + KTN March', { primaryState: 'SGR', partnerState: 'KTN', leaveBudget: 3 }, '2027-03-01', '2027-03-19'],
    ['SGR + SWK June', { primaryState: 'SGR', partnerState: 'SWK', leaveBudget: 4 }, '2027-05-29', '2027-06-12'],
    ['KTN + SWK pin', { primaryState: 'KTN', partnerState: 'SWK', leaveBudget: 4, pinned: ['2027-05-19'] }, '2027-05-12', '2027-05-26'],
  ];
  for (let leaveBudget = 1; leaveBudget <= 6; leaveBudget++) {
    cases.push([`KUL + JHR budget ${leaveBudget}`, { primaryState: 'KUL', partnerState: 'JHR', leaveBudget }, '2027-01-29', '2027-02-12']);
  }
  it.each(cases)('beats every alternative: %s', (_name, input, from, to) => {
    const { total, leave, excluded } = bruteForce(input, from, to);
    const { summary, days } = optimize({ ...input, excluded });
    const pinCost = days.filter((d) => d.pinned).reduce((n, d) => n + Number(d.leave) + Number(d.partnerLeave), 0);
    expect(summary.totalDaysOff).toBe(total);
    expect(summary.leaveUsed + summary.partnerLeaveUsed - pinCost).toBe(leave);
  });

  const checkInvariants = (plan: Plan) => {
    const { primaryState, partnerState, leaveBudget } = plan.input;
    const people = [
      { off: naturallyOff(primaryState), leave: new Set(plan.breaks.flatMap((b) => b.leaveDates)), used: plan.summary.leaveUsed },
    ];
    if (partnerState) {
      people.push({
        off: naturallyOff(partnerState),
        leave: new Set(plan.breaks.flatMap((b) => b.partnerLeaveDates)),
        used: plan.summary.partnerLeaveUsed,
      });
    }
    const seen = new Set<ISODate>();
    for (const p of people) {
      expect(p.leave.size).toBe(p.used);
      expect(p.used).toBeLessThanOrEqual(leaveBudget);
      expect([...p.leave].some((d) => p.off.has(d))).toBe(false);
    }
    for (const b of plan.breaks) {
      expect(b.totalDays).toBeGreaterThanOrEqual(4);
      for (const { date } of b.days) {
        expect(seen.has(date)).toBe(false);
        seen.add(date);
        expect(people.every((p) => p.off.has(date) || p.leave.has(date))).toBe(true);
      }
    }
    expect(seen.size).toBe(plan.summary.totalDaysOff);
    expect(plan.days.filter((d) => d.inBreak)).toHaveLength(seen.size);
  };

  it.each(STATES.map((s) => s.code))('holds the invariants for %s at every budget', (primaryState) => {
    let previous = 0;
    for (let leaveBudget = 0; leaveBudget <= 20; leaveBudget++) {
      const plan = optimize({ primaryState, leaveBudget });
      checkInvariants(plan);
      expect(plan.summary.totalDaysOff).toBeGreaterThanOrEqual(previous);
      previous = plan.summary.totalDaysOff;
      const partnerState = primaryState === 'KTN' ? 'SGR' : 'KTN';
      checkInvariants(optimize({ primaryState, partnerState, leaveBudget }));
    }
  });
});

describe('exports', () => {
  const plan = optimize({ primaryState: 'SGR', partnerState: 'SWK', leaveBudget: 8 });
  const empty = optimize({ primaryState: 'SGR', leaveBudget: 0 });

  it('writes a valid all-day calendar', () => {
    const ics = buildIcs(plan);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/);
    for (const line of ics.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    const uids = ics.match(/^UID:.*$/gm)!;
    expect(new Set(uids).size).toBe(uids.length);
    expect(ics).toContain('Annual leave (Sarawak)');

    const single = buildIcs(optimize({ primaryState: 'SGR', leaveBudget: 1 }));
    expect(single).toContain('DTSTART;VALUE=DATE:20270312\r\nDTEND;VALUE=DATE:20270313\r\n');
    expect(single.replaceAll('\r\n ', '')).toContain('Sun 14 Mar 2027\\, 5 days off in a row.\\nIncludes a tentative');
    expect(buildIcs(empty)).not.toContain('VEVENT');
  });

  it('covers every leave day exactly once', () => {
    const events = buildIcs(plan).matchAll(/DTSTART;VALUE=DATE:(\d{4})(\d\d)(\d\d)\r\nDTEND;VALUE=DATE:(\d{4})(\d\d)(\d\d)/g);
    let covered = 0;
    for (const [, y, m, d, y2, m2, d2] of events) {
      covered += (Date.UTC(+y2, +m2 - 1, +d2) - Date.UTC(+y, +m - 1, +d)) / 86_400_000;
    }
    expect(covered).toBe(plan.summary.leaveUsed + plan.summary.partnerLeaveUsed);
  });

  it('writes the WhatsApp text in both languages', () => {
    const single = optimize({ primaryState: 'SGR', leaveBudget: 1 });
    const en = buildWhatsApp(single, 'en');
    expect(en).toContain('*Wed 10 Mar to Sun 14 Mar* (5 days)\nApply for: Fri 12 Mar');
    expect(en).toContain('1 leave day for 5 days off');
    expect(en).toContain('tentative');
    const bm = buildWhatsApp(single, 'bm');
    expect(bm).toContain('*Rab 10 Mac hingga Ahd 14 Mac* (5 hari)\nMohon cuti: Jum 12 Mac');
    expect(bm).toContain('belum muktamad');
    expect(buildWhatsApp(plan, 'en')).toContain('\nSarawak: ');
    expect(buildWhatsApp(optimize({ primaryState: 'SGR', leaveBudget: 2, includeTentative: false }), 'en')).not.toContain('tentative');
    for (const lang of ['en', 'bm'] as const) {
      expect(buildWhatsApp(empty, lang)).toMatch(/\n\nCuti 2027$/);
      expect(buildWhatsApp(plan, lang)).not.toContain('—');
    }
  });
});
