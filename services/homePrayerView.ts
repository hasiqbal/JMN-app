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
  /** "Asr" in "Asr Jamaat". */
  title: string;
  /** "Jamaat" or "begins". */
  titleRest: string;
  time: string;
  /** The countdown runs to this moment. Null while a jamaat is in progress. */
  target: Date | null;
  /** The jamaat has just started. */
  inProgress: boolean;
  /** "Makrooh time" or "No prayer now", otherwise empty. The timetable shows which prayer is in. */
  status: string;
  /** Line under the countdown: the jamaat of the prayer that is coming, or what follows it. */
  line: string;
  lineStrong: string;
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

export const JAMAAT_IN_PROGRESS_MINUTES = 15;
const MAKROOH_MINUTES_BEFORE_MAGHRIB = 20;
const SUNRISE_LIGHT_MINUTES = 60;
const DUHA_MINUTES_AFTER_SUNRISE = 55;
const MINUTE = 60_000;
const DAILY = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'] as const;
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

const isClock = (value: string | null | undefined): value is string => /^\d{1,2}:\d{2}$/.test(value ?? '');
const find = (prayers: readonly TimetableEntry[], name: string) => prayers.find((p) => p.name === name);

type Event = {
  title: string;
  time: string;
  at: Date;
  kind: 'jamaat' | 'begins';
  /** Which prayer this belongs to. */
  period: string;
};

/** Every jamaat and prayer start for one day, in order. */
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
    if (prayer.name === 'Zawaal') continue;
    const isJumuah = prayer.name === 'Dhuhr' && !!jumuah?.length;
    events.push({
      title: isJumuah ? 'Jummah' : prayer.name,
      time: prayer.time,
      at: prayer.timeDate,
      kind: 'begins',
      period: isJumuah ? 'Jummah' : prayer.name,
    });
    if (isJumuah) {
      jumuah!.forEach((time, i) => jamaat(jumuah!.length > 1 ? `${ORDINAL[i]} Jummah` : 'Jummah', 'Jummah', time));
    } else if ((DAILY as readonly string[]).includes(prayer.name)) {
      jamaat(prayer.name, prayer.name, prayer.iqamah);
    }
  }
  eid?.forEach((time, i) => jamaat(eid.length > 1 ? `${ORDINAL[i] ?? `${i + 1}th`} Eid` : 'Eid', 'Eid', time));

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

export function getHomeMoment(params: {
  prayers: readonly TimetableEntry[];
  tomorrow?: readonly TimetableEntry[] | null;
  now: Date;
  /** Today's Jummah jamaats, on Fridays only. */
  jumuah?: readonly string[] | null;
  /** Today's Eid jamaats, on Eid only. */
  eid?: readonly string[] | null;
}): HomeMoment | null {
  const { prayers, tomorrow, now, jumuah = null, eid = null } = params;
  if (!prayers.length) return null;

  const sky = getSky(prayers, now);
  const status = describeNow(prayers, now, jumuah);
  const today = dayEvents(prayers, prayers[0].timeDate, jumuah, eid);
  const fajrTomorrow = tomorrow && find(tomorrow, 'Fajr');
  const later = fajrTomorrow ? dayEvents([fajrTomorrow], fajrTomorrow.timeDate, null, null) : [];
  const events = [...today, ...later];

  const past = events.filter((event) => event.at <= now);
  const last = past[past.length - 1];
  const upcoming = events.filter((event) => event.at > now);

  const lastJamaat = [...past].reverse().find((event) => event.kind === 'jamaat');
  const inProgress = !!lastJamaat
    && now.getTime() - lastJamaat.at.getTime() < JAMAAT_IN_PROGRESS_MINUTES * MINUTE;

  const describeNext = (after: Date, skipPeriod?: string): Pick<HomeMoment, 'line' | 'lineStrong'> => {
    const next = events.find((event) => event.at > after
      && event.title !== 'Ishraq'
      && (event.period !== skipPeriod || event.kind === 'jamaat'));
    if (!next) return { line: '', lineStrong: '' };
    // A second Jummah or Eid jamaat, straight after the first.
    if (next.kind === 'jamaat' && next.period === skipPeriod) return { line: `${next.title.split(' ')[0]} Jamaat`, lineStrong: next.time };
    return { line: `Next, ${next.title}`, lineStrong: next.time };
  };

  if (inProgress && lastJamaat) {
    return {
      sky,
      status,
      title: lastJamaat.title,
      titleRest: 'Jamaat',
      time: lastJamaat.time,
      target: null,
      inProgress: true,
      ...describeNext(now, lastJamaat.period),
    };
  }

  // On Fridays the jamaat matters more than the start of the prayer, all morning.
  const isMorning = !!last && ['Ishraq', 'Eid'].includes(last.period) && ['sunrise', 'dhuhr'].includes(sky);
  let focus = upcoming[0];
  if (focus && jumuah?.length && focus.title === 'Jummah' && focus.kind === 'begins' && isMorning) {
    focus = upcoming.find((event) => event.period === 'Jummah' && event.kind === 'jamaat') ?? focus;
  }
  if (!focus) {
    // Tomorrow's times are not on this phone yet, so there is nothing to count down to.
    return lastJamaat ? {
      sky,
      status,
      title: lastJamaat.period,
      titleRest: 'Jamaat was',
      time: lastJamaat.time,
      target: null,
      inProgress: false,
      line: "Tomorrow's times are not available yet",
      lineStrong: '',
    } : null;
  }

  const base = {
    sky,
    status,
    title: focus.title,
    titleRest: focus.kind === 'jamaat' ? 'Jamaat' : focus.title === 'Sunrise' ? '' : 'begins',
    time: focus.time,
    target: focus.at,
    inProgress: false,
  };

  // Always about what is coming: never the jamaat of the prayer before it.
  if (focus.kind === 'jamaat') return { ...base, ...describeNext(focus.at, focus.period) };
  const ownJamaat = events.find((event) => event.kind === 'jamaat' && event.period === focus.period && event.at >= focus.at);
  return ownJamaat
    ? { ...base, line: 'Jamaat', lineStrong: ownJamaat.time }
    : { ...base, ...describeNext(focus.at) };
}

/** Times when prayer is not offered, taken from the same rule as the timetable highlight. */
function describeNow(prayers: readonly TimetableEntry[], now: Date, jumuah: readonly string[] | null): string {
  const { rows, extras } = getHomeTable(prayers, now, jumuah);
  const row = rows.find((entry) => entry.state === 'current');
  const extra = extras.find((entry) => entry.current);
  if (row?.key === 'Sunrise' || extra?.key === 'Zawaal') return 'No prayer now';
  const maghrib = find(prayers, 'Maghrib');
  if (row?.key === 'Asr' && maghrib
    && maghrib.timeDate.getTime() - now.getTime() <= MAKROOH_MINUTES_BEFORE_MAGHRIB * MINUTE) return 'Makrooh time';
  return '';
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

function timeLeft(target: Date, now: Date): { h: number; m: number; s: number } {
  const seconds = Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 1000));
  if (seconds < 3600) return { h: 0, m: Math.floor(seconds / 60), s: seconds % 60 };
  // From an hour upwards the seconds are not shown, so round up to the whole minute.
  const minutes = Math.ceil(seconds / 60);
  return { h: Math.floor(minutes / 60), m: minutes % 60, s: 0 };
}

/** "8m 14s", or "1h 34m" from an hour upwards. */
export function formatCountdown(target: Date, now: Date): string {
  const { h, m, s } = timeLeft(target, now);
  if (h) return m ? `${h}h ${m}m` : `${h}h`;
  return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

/** The same, in full words for screen readers. */
export function speakCountdown(target: Date, now: Date): string {
  const { h, m, s } = timeLeft(target, now);
  const part = (value: number, unit: string) => (value ? `${value} ${unit}${value === 1 ? '' : 's'}` : '');
  return [part(h, 'hour'), part(m, 'minute'), part(s, 'second')].filter(Boolean).join(' ') || 'moments';
}

export function isSameLondonDay(a: Date, b: Date): boolean {
  return getLondonDateKey(a) === getLondonDateKey(b);
}
