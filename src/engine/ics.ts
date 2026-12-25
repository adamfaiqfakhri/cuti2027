import { addDays, formatDate } from './dates';
import { stateInfo } from './holidays';
import type { Break, ISODate, Plan, StateCode } from './types';

const escapeText = (s: string): string => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
const compact = (date: ISODate): string => date.replaceAll('-', '');

/** RFC 5545 §3.1: at most 75 octets a line, never splitting a UTF-8 character. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let out = '';
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > 75) {
      out += '\r\n ';
      octets = 1;
    }
    out += char;
    octets += size;
  }
  return out;
}

function contiguous(dates: ISODate[]): ISODate[][] {
  const blocks: ISODate[][] = [];
  for (const date of dates) {
    const block = blocks.at(-1);
    if (block && addDays(block[block.length - 1], 1) === date) block.push(date);
    else blocks.push([date]);
  }
  return blocks;
}

function events(b: Break, dates: ISODate[], state: StateCode, who: 'primary' | 'partner'): string[] {
  const description =
    `Break: ${formatDate(b.start, 'en')} to ${formatDate(b.end, 'en')} 2027, ${b.totalDays} days off in a row.` +
    (b.tentative ? '\nIncludes a tentative holiday date. Check the official announcement before you book.' : '');
  return contiguous(dates).flatMap((block) => [
    'BEGIN:VEVENT',
    `UID:${block[0]}-${state}-${who}@cuti2027`,
    // Fixed, so the same plan always exports the same file.
    'DTSTAMP:20261225T000000Z',
    `DTSTART;VALUE=DATE:${compact(block[0])}`,
    `DTEND;VALUE=DATE:${compact(addDays(block[block.length - 1], 1))}`,
    `SUMMARY:${escapeText(`Annual leave (${stateInfo(state).en})`)}`,
    `DESCRIPTION:${escapeText(description)}`,
    'TRANSP:OPAQUE',
    'END:VEVENT',
  ]);
}

export function buildIcs(plan: Plan): string {
  const { primaryState, partnerState } = plan.input;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cuti 2027//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...[...plan.breaks]
      .sort((a, b) => a.start.localeCompare(b.start))
      .flatMap((b) => [
        ...events(b, b.leaveDates, primaryState, 'primary'),
        ...(partnerState ? events(b, b.partnerLeaveDates, partnerState, 'partner') : []),
      ]),
    'END:VCALENDAR',
  ];
  return lines.map((line) => `${fold(line)}\r\n`).join('');
}
