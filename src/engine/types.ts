/** Shared contract between the engine, the web app and the launch video. */

/** Calendar date as `YYYY-MM-DD`. No time zones anywhere. */
export type ISODate = string;

export type StateCode =
  | 'JHR' | 'KDH' | 'KTN' | 'MLK' | 'NSN' | 'PHG' | 'PRK' | 'PLS'
  | 'PNG' | 'SBH' | 'SWK' | 'SGR' | 'TRG' | 'KUL' | 'PJY' | 'LBN';

export type Weekend = 'fri-sat' | 'sat-sun';

export interface StateInfo {
  code: StateCode;
  en: string;
  bm: string;
  weekend: Weekend;
}

/** A holiday as it applies to one state, replacements already resolved. */
export interface Holiday {
  date: ISODate;
  en: string;
  bm: string;
  /** Religious or lunar date, or a replacement day still to be gazetted. */
  tentative: boolean;
  /** True when this is the day given in lieu of a holiday on the weekly rest day. */
  replacement: boolean;
}

export interface PlanInput {
  primaryState: StateCode;
  /** Set to turn on Dual-State Overlap Mode. */
  partnerState?: StateCode;
  /** 0–20. In dual mode it is each person's budget. */
  leaveBudget: number;
  /** Default 4. */
  minStreakLength?: number;
  /** Default true. */
  includeTentative?: boolean;
  /** Days the user pinned as leave. They count against the budget. */
  pinned?: ISODate[];
  /** Days the user refuses to take as leave. */
  excluded?: ISODate[];
}

export interface DayStatus {
  date: ISODate;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** Primary state's rest day. */
  weekend: boolean;
  /** Primary state's holidays on this date (can be more than one). */
  holidays: Holiday[];
  /** Partner state's; false / empty in single mode. */
  partnerWeekend: boolean;
  partnerHolidays: Holiday[];
  /** The primary person applies for leave on this day. */
  leave: boolean;
  /** The partner applies for leave on this day. */
  partnerLeave: boolean;
  pinned: boolean;
  /** Dual mode only: BOTH states are off by weekend or holiday, before any leave. */
  overlap: boolean;
  /** Part of a recommended or pinned break. */
  inBreak: boolean;
}

/** One ranked stretch of consecutive days off. In dual mode both people are off every day. */
export interface Break {
  /** 1 = best ROI. */
  rank: number;
  start: ISODate;
  end: ISODate;
  totalDays: number;
  /** Exact dates the primary person applies for. */
  leaveDates: ISODate[];
  /** Exact dates the partner applies for; empty in single mode. */
  partnerLeaveDates: ISODate[];
  /** totalDays / leave days of whichever person spends more. */
  roi: number;
  /** Every day from start to end. */
  days: DayStatus[];
  /** Distinct holidays of either state inside the break. */
  holidays: Holiday[];
  /** The break relies on at least one tentative date. */
  tentative: boolean;
}

export interface PlanSummary {
  /** Leave the primary person spends. */
  leaveUsed: number;
  partnerLeaveUsed: number;
  /** Sum of totalDays over all breaks. */
  totalDaysOff: number;
  /** totalDaysOff / max(leaveUsed, partnerLeaveUsed); 0 when no leave is used. */
  multiplier: number;
  longestStreak: number;
  /** Dual mode: days in the year both states are off before any leave. */
  overlapDays: number;
  /** Pins alone exceed the budget. */
  overBudget: boolean;
}

export interface Plan {
  input: PlanInput;
  /** Sorted by rank. Sort by `start` for a chronological view. */
  breaks: Break[];
  /** All 365 days of 2027, in order. */
  days: DayStatus[];
  summary: PlanSummary;
}

export type Lang = 'en' | 'bm';
