/**
 * When the donation pop-up may open by itself. Plain functions, no app state
 * (tested in scripts/test-homepage.mjs).
 */
import { getLondonDateParts, getLondonWeekday } from './londonTime';

export type ReminderFrequencyChoice = 'weekly' | 'fridays' | 'monthly';
export type ReminderVariant = 'standard' | 'friday';

export type ReminderRecord = {
  enabled: boolean;
  frequency: ReminderFrequencyChoice;
  /** Last time the pop-up opened, by itself or by a tap. */
  lastSeenAt: number | null;
  /** Last donation the payment provider confirmed. */
  lastDonatedAt: number | null;
  /** Set when someone leaves for the payment page. */
  checkoutStartedAt: number | null;
};

export type ReminderTiming = {
  quietMinutesBeforeJamaat: number;
  quietMinutesAfterJamaat: number;
  quietDaysAfterDonation: number;
};

const DAY = 86_400_000;
const CHECKOUT_QUIET = 2 * 3_600_000;

/** Counts whole London days, so "same day" does not depend on the phone's time zone. */
function londonDay(value: Date): number {
  const { year, month, day } = getLondonDateParts(value);
  return Date.UTC(year, month - 1, day) / DAY;
}
/** Weeks run Monday to Sunday (1 January 1970 was a Thursday). */
const londonWeek = (value: Date) => Math.floor((londonDay(value) + 3) / 7);

export function quietUntil(record: ReminderRecord, quietDays: number): Date | null {
  return record.lastDonatedAt ? new Date(record.lastDonatedAt + quietDays * DAY) : null;
}

export function chooseReminder(
  record: ReminderRecord,
  now: Date,
  jamaats: readonly Date[],
  timing: ReminderTiming,
): ReminderVariant | null {
  if (!record.enabled) return null;

  const quiet = quietUntil(record, timing.quietDaysAfterDonation);
  if (quiet && now < quiet) return null;
  if (record.checkoutStartedAt && now.getTime() - record.checkoutStartedAt < CHECKOUT_QUIET) return null;

  const nearJamaat = jamaats.some((jamaat) => {
    const minutes = (jamaat.getTime() - now.getTime()) / 60_000;
    return minutes <= timing.quietMinutesBeforeJamaat && minutes > -timing.quietMinutesAfterJamaat;
  });
  if (nearJamaat) return null;

  const last = record.lastSeenAt ? new Date(record.lastSeenAt) : null;
  if (last && londonDay(last) === londonDay(now)) return null;

  const isFriday = getLondonWeekday(now) === 5;
  if (record.frequency === 'monthly') {
    if (last && londonDay(now) - londonDay(last) < 30) return null;
    return isFriday ? 'friday' : 'standard';
  }
  if (isFriday) return 'friday';
  if (record.frequency === 'fridays') return null;
  return last && londonWeek(last) === londonWeek(now) ? null : 'standard';
}
