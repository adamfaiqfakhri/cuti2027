import { formatDate } from './dates';
import { stateInfo } from './holidays';
import type { Lang, Plan } from './types';

const plural = (n: number, noun: string): string => `${n} ${noun}${n === 1 ? '' : 's'}`;

const TEXT = {
  en: {
    title: 'My 2027 leave plan',
    dualTitle: 'Our 2027 leave plan',
    total: (leave: number, off: number) => `${plural(leave, 'leave day')} for ${plural(off, 'day')} off`,
    dualTotal: (mine: string, theirs: string, off: number) =>
      `${plural(off, 'day')} off together. Leave days: ${mine}, ${theirs}`,
    to: 'to',
    days: (n: number) => plural(n, 'day'),
    apply: 'Apply for',
    none: 'No breaks in this plan yet.',
    tentative:
      'Note: some holiday dates are tentative and may shift by a day. Check the official announcement before you book.',
  },
  bm: {
    title: 'Pelan cuti saya 2027',
    dualTitle: 'Pelan cuti kita 2027',
    total: (leave: number, off: number) => `Mohon ${leave} hari cuti, dapat rehat ${off} hari`,
    dualTotal: (mine: string, theirs: string, off: number) =>
      `Rehat bersama ${off} hari. Hari cuti dimohon: ${mine}, ${theirs}`,
    to: 'hingga',
    days: (n: number) => `${n} hari`,
    apply: 'Mohon cuti',
    none: 'Belum ada cuti dalam pelan ini.',
    tentative:
      'Nota: ada tarikh cuti umum yang belum muktamad dan mungkin berubah sehari. Semak pengumuman rasmi sebelum buat tempahan.',
  },
};

export function buildWhatsApp(plan: Plan, lang: Lang): string {
  const t = TEXT[lang];
  const { input, summary } = plan;
  const mine = stateInfo(input.primaryState)[lang];
  const theirs = input.partnerState && stateInfo(input.partnerState)[lang];
  const breaks = [...plan.breaks].sort((a, b) => a.start.localeCompare(b.start));
  const list = (dates: string[]): string => dates.map((d) => formatDate(d, lang)).join(', ');

  const blocks = breaks.map((b, i) => {
    const lines = [`${i + 1}. *${formatDate(b.start, lang)} ${t.to} ${formatDate(b.end, lang)}* (${t.days(b.totalDays)})`];
    if (!theirs) lines.push(`${t.apply}: ${list(b.leaveDates)}`);
    else {
      if (b.leaveDates.length) lines.push(`${mine}: ${list(b.leaveDates)}`);
      if (b.partnerLeaveDates.length) lines.push(`${theirs}: ${list(b.partnerLeaveDates)}`);
    }
    return lines.join('\n');
  });

  const total = theirs
    ? t.dualTotal(`${mine} ${summary.leaveUsed}`, `${theirs} ${summary.partnerLeaveUsed}`, summary.totalDaysOff)
    : t.total(summary.leaveUsed, summary.totalDaysOff);
  return [
    theirs ? `*${t.dualTitle}* (${mine} + ${theirs})` : `*${t.title}* (${mine})`,
    ...(breaks.length ? [total, ...blocks] : [t.none]),
    ...(breaks.some((b) => b.tentative) ? [t.tentative] : []),
    'Cuti 2027',
  ].join('\n\n');
}
