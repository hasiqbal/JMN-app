import { addLondonCalendarDays, getLondonWeekday } from '@/services/londonTime';
import { getJumuahInfo } from '@/services/prayerService';
import { findJamaatChange } from '@/services/homePrayerView';
import { lookupTimetable } from '@/services/timetableData';

/** How far ahead to look, in days. */
const AHEAD = 45;
const FRIDAY = 5;

const JAMAATS = { Fajr: 'iqFajr', Dhuhr: 'iqDhuhr', Asr: 'iqAsr', Isha: 'iqIsha' } as const;

export type JamaatChange = { from: string; to: string; date: Date };

/**
 * The next day on which the masjid's jamaat for one prayer moves to a different time, or null.
 * Maghrib is left out: it follows the sunset, so it moves every day.
 * On a Friday the midday jamaats are Jummah, so those are compared with later Fridays, and
 * Dhuhr on an ordinary day is never compared with a Friday. `shown` is the jamaat already on
 * screen, which may have been corrected in the portal.
 */
export function nextJamaatChange(prayer: string, from: Date, shown?: string): JamaatChange | null {
  if (prayer === 'Maghrib' || prayer === 'Sunrise') return null;
  const days = Array.from({ length: AHEAD }, (_, i) => addLondonCalendarDays(from, i + 1));

  if (prayer === 'Dhuhr' && getLondonWeekday(from) === FRIDAY) {
    const now = getJumuahInfo(from);
    for (const date of days) {
      const then = getJumuahInfo(date);
      if (now && then && (then.jamaat1 !== now.jamaat1 || then.jamaat2 !== now.jamaat2)) {
        return { from: `${now.jamaat1} and ${now.jamaat2}`, to: `${then.jamaat1} and ${then.jamaat2}`, date };
      }
    }
    return null;
  }

  // Read straight from the timetable: building every day's full times is far too slow for a tap.
  const field = JAMAATS[prayer as keyof typeof JAMAATS];
  if (!field) return null;
  const jamaat = shown || lookupTimetable(from)?.[field];
  if (!jamaat) return null;
  const change = findJamaatChange(prayer, jamaat, days
    .filter((date) => prayer !== 'Dhuhr' || getLondonWeekday(date) !== FRIDAY)
    .map((date) => ({ date, prayers: [{ name: prayer, iqamah: lookupTimetable(date)?.[field] }] })));
  return change && { from: jamaat, to: change.time, date: change.date };
}
