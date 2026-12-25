import type { ISODate, Lang } from './types';

const NAMES = {
  en: {
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  },
  bm: {
    days: ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'],
    months: ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogos', 'Sep', 'Okt', 'Nov', 'Dis'],
  },
};

// A date-only ISO string is parsed as UTC midnight, so none of this depends on the local zone.
export const weekdayOf = (date: ISODate): number => new Date(date).getUTCDay();

export const addDays = (date: ISODate, n: number): ISODate =>
  new Date(Date.parse(date) + n * 86_400_000).toISOString().slice(0, 10);

/** Every date of 2027, in order. */
export const DATES_2027: ISODate[] = Array.from({ length: 365 }, (_, i) => addDays('2027-01-01', i));

/** "Fri 12 Mar" / "Jum 12 Mac" */
export const formatDate = (date: ISODate, lang: Lang): string =>
  `${NAMES[lang].days[weekdayOf(date)]} ${Number(date.slice(8))} ${NAMES[lang].months[Number(date.slice(5, 7)) - 1]}`;
