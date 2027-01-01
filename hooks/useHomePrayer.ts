import { useEffect, useMemo, useState } from 'react';
import { useMinuteClock } from '@/hooks/useMinuteClock';
import { usePrayerTimes } from '@/hooks/usePrayerTimes';
import { fetchEidUlAdha, fetchEidUlFitr } from '@/services/eidService';
import { getHijriDayNumber, getHijriMonthFromAnyFormat } from '@/services/hijriDateUtils';
import { getHomeMoment, getHomeTable, getJamaatMoments, getOccasionTimes, type OccasionTime } from '@/services/homePrayerView';
import { addLondonCalendarDays, getLondonDateKey, getLondonWeekday } from '@/services/londonTime';
import { getJumuahInfo, getPrayerTimesFromTimetable, type PrayerTimesData } from '@/services/prayerService';

type Eid = 'fitr' | 'adha';
const EID_NAMES: Record<Eid, string> = { fitr: 'Eid ul Fitr', adha: 'Eid ul Adha' };
/** Used only until the masjid's Eid times have been published in the portal. */
const EID_FALLBACK = ['06:30'];

function getEid(hijriDate: string | undefined): Eid | null {
  if (!hijriDate) return null;
  const day = Number.parseInt(getHijriDayNumber(hijriDate) || '0', 10);
  const month = getHijriMonthFromAnyFormat(hijriDate).toLowerCase().replace(/[^a-z]/g, '');
  if (day === 1 && ['shawwal', 'shawaal', 'shawal'].includes(month)) return 'fitr';
  if (day === 10 && ['dhulhijjah', 'zulhijjah', 'dhualhijjah', 'dhilhijjah'].includes(month)) return 'adha';
  return null;
}

function getJumuah(date: Date): string[] | null {
  const info = getJumuahInfo(date);
  return info ? [info.jamaat1, info.jamaat2] : null;
}

function getDateLine(now: Date, hijriDate: string | undefined) {
  const part = (options: Intl.DateTimeFormatOptions) => now.toLocaleDateString('en-GB', { timeZone: 'Europe/London', ...options });
  const hijri = hijriDate
    ? [getHijriDayNumber(hijriDate), getHijriMonthFromAnyFormat(hijriDate), hijriDate.match(/\b(\d{4})\b/)?.[1]].filter(Boolean).join(' ')
    : '';
  // Short month names, so the Hijri date always fits beside it.
  return { gregorian: `${part({ weekday: 'short' })} ${part({ day: 'numeric' })} ${part({ month: 'short' })}`, hijri };
}

/** Jummah or Eid, shown above the donation area. */
export type HomeOccasion = { name: string; when: 'today' | 'tomorrow'; day: string; times: OccasionTime[] };
const THURSDAY = 4;

function getOccasion(name: string, when: HomeOccasion['when'], times: readonly string[], now: Date): HomeOccasion | null {
  const date = when === 'today' ? now : addLondonCalendarDays(now, 1);
  const entries = getOccasionTimes(times, date, now);
  return entries.length > 0 ? {
    name, when, times: entries,
    day: date.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''),
  } : null;
}

/** Everything the top of the homepage needs, refreshed on the minute. */
export function useHomePrayer() {
  const now = useMinuteClock();
  const { data, tomorrowData, loading, error, refresh } = usePrayerTimes({ live: false });
  const [eidTimes, setEidTimes] = useState<Record<Eid, string[]>>({ fitr: [], adha: [] });

  useEffect(() => {
    let mounted = true;
    const load = async (eid: Eid, fetchTimes: typeof fetchEidUlFitr) => {
      try {
        const times = ((await fetchTimes())?.jamaats ?? []).map((entry) => entry.time).filter((time): time is string => !!time);
        if (mounted && times.length > 0) setEidTimes((previous) => ({ ...previous, [eid]: Array.from(new Set(times)) }));
      } catch (loadError) {
        if (__DEV__) console.warn(`[Home] ${EID_NAMES[eid]} load failed:`, loadError);
      }
    };
    void load('fitr', fetchEidUlFitr);
    void load('adha', fetchEidUlAdha);
    return () => { mounted = false; };
  }, []);

  const view = useMemo(() => {
    const today: PrayerTimesData | null = data;
    if (!today) return null;

    const tomorrow = tomorrowData;
    const jumuah = getJumuah(now);
    const jumuahTomorrow = getJumuah(addLondonCalendarDays(now, 1));
    const timesFor = (eid: Eid) => (eidTimes[eid].length > 0 ? eidTimes[eid] : EID_FALLBACK);
    const eidToday = getEid(today.hijriDate);
    const eidTomorrow = getEid(tomorrow?.hijriDate);
    const eid = eidToday ? timesFor(eidToday) : null;
    const started = (name: string) => {
      const start = today.prayers.find((prayer) => prayer.name === name)?.timeDate;
      return !!start && now >= start;
    };

    const eidOccasion = eidToday
      ? getOccasion(EID_NAMES[eidToday], 'today', timesFor(eidToday), now)
      : eidTomorrow && started('Maghrib') ? getOccasion(EID_NAMES[eidTomorrow], 'tomorrow', timesFor(eidTomorrow), now) : null;

    return {
      eidOccasion,
      moment: getHomeMoment({
        prayers: today.prayers,
        tomorrow: tomorrow?.prayers,
        yesterday: started('Fajr') ? null : getPrayerTimesFromTimetable(addLondonCalendarDays(now, -1))?.prayers,
        now, jumuah, eid, loading,
      }),
      today: getHomeTable(today.prayers, now, jumuah),
      tomorrow: tomorrow ? getHomeTable(tomorrow.prayers, null, jumuahTomorrow) : null,
      jamaats: getJamaatMoments(today.prayers, jumuah, eid),
      hasSecondJamaat: !!jumuah && jumuah.length > 1,
    };
  }, [data, tomorrowData, loading, now, eidTimes]);

  // Jummah times do not wait for the timetable, so the strip is in its place from the first frame.
  const jumuahOccasion = useMemo(() => {
    const today = getJumuah(now);
    if (today) return getOccasion('Jummah', 'today', today, now);
    return getLondonWeekday(now) === THURSDAY ? getOccasion('Jummah', 'tomorrow', getJumuah(addLondonCalendarDays(now, 1)) ?? [], now) : null;
  }, [now]);

  const dateLine = useMemo(() => getDateLine(now, data?.hijriDate), [now, data?.hijriDate]);

  return { data, dateLine, error, now, occasion: view?.eidOccasion ?? jumuahOccasion, refresh, view, dayKey: getLondonDateKey(now) };
}
