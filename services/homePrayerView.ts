/**
 * What the top of the homepage says, worked out from the masjid timetable.
 * Plain functions with no app state, so every moment of the day can be tested
 * (see scripts/test-homepage.mjs). No prayer time is ever written in here.
 */
import { createLondonDateTime, getLondonDateKey } from './londonTime';

export type SkyKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type TimetableEntry = { name: string; time: string; iqamah: string; timeDate: Date };

export type HomeMoment = {
  sky: SkyKey;
  /** What is coming: "Asr begins", "Asr Jamaat", "First Jummah". */
  title: string;
  time: string;
  /** The countdown runs to this moment. Null when it is not known. */
  target: Date | null;
  /** The event before it, where the progress line starts. Null when it is not known. */
  from: Date | null;
  /** The quieter row under the line: words on the left, a time on the right. */
  label: string;
  value: string;
};

export type HomeRow = {
  key: string;
  label: string;
  begins: string;
  jamaat: string;
  secondJamaat?: string;
  state: 'past' | 'current' | 'upcoming';
  quiet?: boolean;
};

export type HomeExtra = { key: string; label: string; time: string; current: boolean; past: boolean };

/** How long the last Jummah or Eid jamaat stays on screen after it starts. */
export const JAMAAT_IN_PROGRESS_MINUTES = 15;
const MAKROOH_MINUTES_BEFORE_MAGHRIB = 20;
const SUNRISE_LIGHT_MINUTES = 60;
const DUHA_MINUTES_AFTER_SUNRISE = 55;
const MINUTE = 60_000;
const DAILY = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
const ORDINAL = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];
const SHORT_ORDINAL = ['1st', '2nd', '3rd'];

const isClock = (value: string | null | undefined): value is string => /^\d{1,2}:\d{2}$/.test(value ?? '');
const find = (prayers: readonly TimetableEntry[], name: string) => prayers.find((p) => p.name === name);

type Event = {
  /** "Asr begins", "Asr Jamaat", "Second Jummah". */
  title: string;
  time: string;
  at: Date;
  kind: 'jamaat' | 'begins';
  /** Which prayer this belongs to. */
  period: string;
};

/** "Jummah" when there is one, otherwise "First Jummah", "Second Jummah"... */
const numbered = (name: string, index: number, count: number) => (count > 1 ? `${ORDINAL[index] ?? index + 1} ${name}` : name);

/**
 * Every jamaat and prayer start for one day, in order. On Fridays people come for the jamaats,
 * so those replace the start of Dhuhr, which is a different time.
 */
function dayEvents(
  prayers: readonly TimetableEntry[],
  day: Date,
  jumuah: readonly string[] | null,
  eid: readonly string[] | null,
): Event[] {
  const events: Event[] = [];
  const jamaat = (title: string, period: string, time: string) => {
    if (isClock(time)) events.push({ title, time, at: createLondonDateTime(day, time), kind: 'jamaat', period });
  };

  for (const prayer of prayers) {
    if (prayer.name === 'Zawaal' || !isClock(prayer.time)) continue;
    if (prayer.name === 'Dhuhr' && jumuah?.length) {
      jumuah.forEach((time, i) => jamaat(numbered('Jummah', i, jumuah.length), 'Jummah', time));
      continue;
    }
    events.push({
      title: prayer.name === 'Sunrise' ? 'Sunrise' : `${prayer.name} begins`,
      time: prayer.time, at: prayer.timeDate, kind: 'begins', period: prayer.name,
    });
    if ((DAILY as readonly string[]).includes(prayer.name)) jamaat(`${prayer.name} Jamaat`, prayer.name, prayer.iqamah);
  }
  eid?.forEach((time, i) => jamaat(`${numbered('Eid', i, eid.length)} Jamaat`, 'Eid', time));

  // A prayer starts before its own jamaat when both are at the same minute (Maghrib).
  return events.sort((a, b) => a.at.getTime() - b.at.getTime() || (a.kind === 'begins' ? -1 : 1));
}

/** Which of the six pictures suits this moment. The golden light lasts an hour, then it is day. */
export function getSky(prayers: readonly TimetableEntry[], now: Date): SkyKey {
  const at = (name: string) => find(prayers, name)?.timeDate;
  const reached = (name: string) => {
    const start = at(name);
    return !!start && now >= start;
  };
  if (reached('Isha')) return 'isha';
  if (reached('Maghrib')) return 'maghrib';
  if (reached('Asr')) return 'asr';
  const sunrise = at('Sunrise');
  if (sunrise && now >= sunrise && now.getTime() < sunrise.getTime() + SUNRISE_LIGHT_MINUTES * MINUTE) return 'sunrise';
  if (reached('Sunrise') || reached('Dhuhr')) return 'dhuhr';
  return reached('Fajr') ? 'fajr' : 'isha';
}

/**
 * What the top of the homepage says: always the next event, how far off it is, and the one after.
 * The countdown, the progress line and the row under it all read the same list of events.
 */
export function getHomeMoment(params: {
  prayers: readonly TimetableEntry[];
  tomorrow?: readonly TimetableEntry[] | null;
  /** Only used before Fajr, when the last event was last night's Isha. */
  yesterday?: readonly TimetableEntry[] | null;
  now: Date;
  /** Today's Jummah jamaats, on Fridays only. */
  jumuah?: readonly string[] | null;
  /** Today's Eid jamaats, on Eid only. */
  eid?: readonly string[] | null;
  /** True while the times are still being fetched. */
  loading?: boolean;
}): HomeMoment | null {
  const { prayers, tomorrow, yesterday, now, jumuah = null, eid = null, loading = false } = params;
  if (!prayers.length) return null;

  const only = (day: readonly TimetableEntry[] | null | undefined, name: string) => {
    const prayer = day && find(day, name);
    return prayer ? dayEvents([prayer], prayer.timeDate, null, null) : [];
  };
  const events = [...only(yesterday, 'Isha'), ...dayEvents(prayers, prayers[0].timeDate, jumuah, eid), ...only(tomorrow, 'Fajr')];
  const sky = getSky(prayers, now);
  const index = events.findIndex((event) => event.at > now);
  const event = events[index];
  const before = index < 0 ? events[events.length - 1] : events[index - 1];

  if (!event) {
    // Tomorrow's times are not on this phone yet, so there is nothing to count down to.
    return before ? {
      sky, title: before.title, time: before.time, target: null, from: null, value: '',
      label: loading ? "Loading tomorrow's times…" : "Tomorrow's times are not available yet",
    } : null;
  }

  return { sky, title: event.title, time: event.time, target: event.at, from: before?.at ?? null, ...describeAfter() };

  function describeAfter(): Pick<HomeMoment, 'label' | 'value'> {
    const maghrib = find(prayers, 'Maghrib');
    if (maghrib && event.at.getTime() === maghrib.timeDate.getTime()
      && maghrib.timeDate.getTime() - now.getTime() <= MAKROOH_MINUTES_BEFORE_MAGHRIB * MINUTE) {
      return { label: 'Makrooh time', value: 'until Maghrib' };
    }
    const next = events[index + 1];
    const dhuhr = find(prayers, 'Dhuhr');
    // Both Jummah jamaats have their own strip, so the useful time here is the start of Dhuhr.
    if (dhuhr && event.period === 'Ishraq' && next?.period === 'Jummah') return { label: 'Dhuhr begins', value: dhuhr.time };
    if (!next) return { label: '', value: '' };
    return { label: event.kind === 'begins' && next.period === event.period ? 'Jamaat' : next.title, value: next.time };
  }
}

/** How far the progress line has come, from 0 to 1, or null when that cannot be known. */
export function getProgress(from: Date | null, target: Date | null, now: number): number | null {
  if (!from || !target) return null;
  const length = target.getTime() - from.getTime();
  const gone = now - from.getTime();
  if (!(length > 0) || Number.isNaN(gone)) return null;
  return Math.max(0, Math.min(1, gone / length));
}

export type OccasionTime = { label: string; time: string; state: 'past' | 'next' | 'later' };

/** Jummah or Eid jamaats one by one, marking those that have gone and the one to come to. Empty once all are over. */
export function getOccasionTimes(times: readonly string[], day: Date, now: Date): OccasionTime[] {
  const starts = times.map((time) => createLondonDateTime(day, time).getTime());
  const over = starts[starts.length - 1] + JAMAAT_IN_PROGRESS_MINUTES * MINUTE;
  if (!times.length || now.getTime() >= over) return [];
  const upcoming = starts.findIndex((start) => start > now.getTime());
  const next = upcoming < 0 ? starts.length - 1 : upcoming;
  return times.map((time, i) => ({ label: SHORT_ORDINAL[i] ?? `${i + 1}th`, time, state: i < next ? 'past' : i === next ? 'next' : 'later' }));
}

const addMinutes = (clock: string, minutes: number) => {
  const [h, m] = clock.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/** The timetable lines. Pass `now` for today, or null for tomorrow. */
export function getHomeTable(
  prayers: readonly TimetableEntry[],
  now: Date | null,
  jumuah: readonly string[] | null = null,
): { rows: HomeRow[]; extras: HomeExtra[] } {
  const at = (name: string) => find(prayers, name)?.timeDate;
  const started = (date?: Date) => !!now && !!date && now >= date;

  let current: string | null = null;
  if (now) {
    if (started(at('Sunrise')) && !started(at('Dhuhr'))) {
      current = started(at('Ishraq')) ? null : 'Sunrise';
    } else {
      // Before Fajr, last night's Isha is still the current prayer.
      current = [...DAILY].reverse().find((name) => started(at(name))) ?? 'Isha';
    }
  }

  const rows = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].flatMap((name, index, order): HomeRow[] => {
    const prayer = find(prayers, name);
    if (!prayer) return [];
    const isJumuah = name === 'Dhuhr' && !!jumuah?.length;
    const nextStart = at(order[index + 1] ?? '');
    return [{
      key: name,
      label: isJumuah ? 'Jummah' : name,
      begins: prayer.time,
      jamaat: isJumuah ? jumuah![0] : isClock(prayer.iqamah) ? prayer.iqamah : '',
      secondJamaat: isJumuah ? jumuah![1] : undefined,
      state: current === name ? 'current' : started(prayer.timeDate) && (!nextStart || started(nextStart) || name === 'Sunrise') ? 'past' : 'upcoming',
      quiet: name === 'Sunrise',
    }];
  });

  const sunrise = find(prayers, 'Sunrise');
  const starts: { key: string; label: string; time?: string; from?: Date }[] = [
    { key: 'Ishraq', label: 'Ishraq', time: find(prayers, 'Ishraq')?.time, from: at('Ishraq') },
    {
      key: 'Duha',
      label: 'Duha',
      time: sunrise ? addMinutes(sunrise.time, DUHA_MINUTES_AFTER_SUNRISE) : undefined,
      from: sunrise ? new Date(sunrise.timeDate.getTime() + DUHA_MINUTES_AFTER_SUNRISE * MINUTE) : undefined,
    },
    { key: 'Zawaal', label: 'Zawal', time: find(prayers, 'Zawaal')?.time, from: at('Zawaal') },
  ];
  const ends = [starts[1].from, starts[2].from, at('Dhuhr')];
  const extras = starts.flatMap((entry, i): HomeExtra[] => (isClock(entry.time)
    ? [{
      key: entry.key,
      label: entry.label,
      time: entry.time,
      current: started(entry.from) && !!ends[i] && !started(ends[i]),
      past: started(entry.from) && started(ends[i]),
    }]
    : []));

  return { rows, extras };
}

/**
 * The next of the five daily prayers. Once Isha has begun that is tomorrow's Fajr,
 * so its row must stress tomorrow's time and not the one that has gone.
 */
export function getNextRow(rows: readonly HomeRow[]): { key: string; tomorrow: boolean } | null {
  const daily = rows.filter((row) => (DAILY as readonly string[]).includes(row.key));
  if (!daily.length) return null;
  const next = daily.find((row) => row.state === 'upcoming');
  return next ? { key: next.key, tomorrow: false } : { key: 'Fajr', tomorrow: true };
}

/** The first later day on which a prayer's jamaat is at a different time. `days` starts from tomorrow. */
export function findJamaatChange(
  prayer: string,
  jamaat: string,
  days: readonly { date: Date; prayers: readonly { name: string; iqamah?: string }[] }[],
): { date: Date; time: string } | null {
  for (const day of days) {
    const time = day.prayers.find((entry) => entry.name === prayer)?.iqamah;
    if (isClock(time) && time !== jamaat) return { date: day.date, time };
  }
  return null;
}

/** Every jamaat today, used to keep the donation pop-up away from them. */
export function getJamaatMoments(
  prayers: readonly TimetableEntry[],
  jumuah: readonly string[] | null,
  eid: readonly string[] | null,
): Date[] {
  if (!prayers.length) return [];
  return dayEvents(prayers, prayers[0].timeDate, jumuah, eid)
    .filter((event) => event.kind === 'jamaat')
    .map((event) => event.at);
}

export type Countdown = { value: string; unit: 'h' | 'm' | 's' }[];

/** "9h 53m 12s", "43m 12s" or "58s", in parts. Whole seconds left, never below zero. */
export function getCountdown(target: Date, now: number): Countdown {
  const left = Math.max(0, Math.ceil((target.getTime() - now) / 1000));
  const h = Math.floor(left / 3600);
  const m = Math.floor(left / 60) % 60;
  const two = (value: number) => String(value).padStart(2, '0');
  return [
    ...(h ? [{ value: String(h), unit: 'h' as const }] : []),
    ...(h || m ? [{ value: h ? two(m) : String(m), unit: 'm' as const }] : []),
    { value: h || m ? two(left % 60) : String(left), unit: 's' },
  ];
}

/** For screen readers, in full words. Only the last minute mentions seconds. */
export function speakCountdown(target: Date, now: Date): string {
  const seconds = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 1000));
  const part = (value: number, unit: string) => (value ? `${value} ${unit}${value === 1 ? '' : 's'}` : '');
  if (seconds < 60) return part(seconds, 'second') || 'moments';
  const minutes = Math.ceil(seconds / 60);
  return [part(Math.floor(minutes / 60), 'hour'), part(minutes % 60, 'minute')].filter(Boolean).join(' ');
}

export function isSameLondonDay(a: Date, b: Date): boolean {
  return getLondonDateKey(a) === getLondonDateKey(b);
}
