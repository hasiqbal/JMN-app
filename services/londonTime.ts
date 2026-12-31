type LondonDateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

/** 01:00 UTC on the last Sunday of a month, when the UK clocks change. */
function lastSundayAtOne(year: number, month: number): number {
  const lastDay = new Date(Date.UTC(year, month + 1, 0, 1));
  return lastDay.getTime() - lastDay.getUTCDay() * 86_400_000;
}

/**
 * Minutes London is ahead of UTC: 60 from the last Sunday of March to the last Sunday of October.
 * Worked out directly because Intl is very slow on Android, and these run thousands of times.
 * `npm run test:homepage` compares the result with Intl for every hour of many years.
 */
function londonOffsetMinutes(date: Date): number {
  const time = date.getTime();
  if (Number.isNaN(time)) throw new RangeError('Invalid date');
  const year = date.getUTCFullYear();
  return time >= lastSundayAtOne(year, 2) && time < lastSundayAtOne(year, 9) ? 60 : 0;
}

export function getLondonDateParts(date: Date): LondonDateParts {
  const london = new Date(date.getTime() + londonOffsetMinutes(date) * 60_000);
  return {
    year: london.getUTCFullYear(),
    month: london.getUTCMonth() + 1,
    day: london.getUTCDate(),
    hour: london.getUTCHours(),
    minute: london.getUTCMinutes(),
    second: london.getUTCSeconds(),
  };
}

export function getLondonDateKey(date: Date): string {
  const { year, month, day } = getLondonDateParts(date);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function addLondonCalendarDays(date: Date, days: number): Date {
  const { year, month, day } = getLondonDateParts(date);
  return new Date(Date.UTC(year, month - 1, day + days, 12));
}

export function createLondonDateTime(date: Date, time: string): Date {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!match) throw new RangeError(`Invalid London prayer time: ${time}`);

  const { year, month, day } = getLondonDateParts(date);
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) throw new RangeError(`Invalid London prayer time: ${time}`);

  const wallClockUtc = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = wallClockUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    timestamp = wallClockUtc - londonOffsetMinutes(new Date(timestamp)) * 60_000;
  }
  return new Date(timestamp);
}

export function isLondonBST(date: Date): boolean {
  return londonOffsetMinutes(date) === 60;
}

export function getLondonWeekday(date: Date): number {
  const { year, month, day } = getLondonDateParts(date);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}
