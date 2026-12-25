import type { DayStatus } from '../engine';

/**
 * One rule for every day tile: fill = the primary state, outline = the partner state only,
 * sky = a holiday both states share. Marks (dot, bar) repeat the meaning without colour.
 */
export function dayClass(d: DayStatus): string {
  const holiday = d.holidays.length > 0;
  const partnerHoliday = d.partnerHolidays.length > 0;
  const fill = d.leave
    ? 'bg-leave font-bold text-bg animate-land'
    : d.overlap && (holiday || partnerHoliday)
      ? 'bg-overlap font-semibold text-bg'
      : holiday
        ? 'bg-holiday font-semibold text-bg'
        : d.weekend
          ? d.inBreak ? 'text-ink' : 'text-dim'
          : 'text-ink';
  const outline =
    d.overlap || d.leave
      ? ''
      : d.partnerLeave
        ? 'ring-2 ring-inset ring-leave animate-land'
        : partnerHoliday
          ? `ring-2 ring-inset ${holiday ? 'ring-bg' : 'ring-holiday'}`
          : d.partnerWeekend
            ? 'ring-1 ring-inset ring-white/30'
            : '';
  const dots = [...d.holidays, ...d.partnerHolidays];
  const mark = dots.length
    ? dots.every((h) => h.tentative)
      ? 'mark-hollow'
      : 'mark-dot'
    : d.overlap
      ? 'mark-bar'
      : '';
  return `day ${fill} ${outline} ${mark}`;
}
