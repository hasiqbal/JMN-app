import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import CalendarDays from 'lucide-react-native/dist/esm/icons/calendar-days';
import ChevronLeft from 'lucide-react-native/dist/esm/icons/chevron-left';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import Moon from 'lucide-react-native/dist/esm/icons/moon';
import RefreshCw from 'lucide-react-native/dist/esm/icons/refresh-cw';
import X from 'lucide-react-native/dist/esm/icons/x';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import { CalendarDay } from '@/components/prayer/CalendarDay';
import { Text } from '@/components/ui/Text';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { Colors, Fonts, Night, Radius, TOUCH } from '@/constants/theme';
import { lookupTimetable, type DayTimetable } from '@/services/timetableData';
import {
  fetchIslamicCalendarEventsForMonth,
  fetchPrayerTimesForMonth,
  type IslamicCalendarEventRow,
  type PrayerTimeRow,
} from '@/services/contentService';
import {
  forceRefreshHijriCalendarYearCache,
  getHijriCalendarForMonthCached,
  getHijriCalendarForYearCached,
} from '@/services/hijriCalendarWarmupService';

export interface MonthDay {
  date: Date;
  key: string;
  day: DayTimetable | null;
  dbRow: PrayerTimeRow | null;
  isToday: boolean;
  isFriday: boolean;
  isCurrentMonth: boolean;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Akhirah',
  'Rajab',
  'Shaaban',
  'Ramadan',
  'Shawwal',
  'Dhul Qadah',
  'Dhul Hijjah',
];

const HIJRI_MONTH_ALIASES: Record<string, number> = {
  muharram: 0,
  safar: 1,
  rabialawwal: 2,
  rabialawal: 2,
  rabiulawwal: 2,
  rabiulawal: 2,
  rabialthani: 3,
  rabialakhir: 3,
  rabiuthani: 3,
  rabiulakhir: 3,
  jumadaalula: 4,
  jumadaula: 4,
  jumadaalawwal: 4,
  jumadaalakhirah: 5,
  jumadaalthaniah: 5,
  rajab: 6,
  shaban: 7,
  shaaban: 7,
  ramadan: 8,
  shawwal: 9,
  dhulqadah: 10,
  dhualqadah: 10,
  dhulhijjah: 11,
  dhualhijjah: 11,
};

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function extractIsoDateFromLinkedGregorianDate(value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  if (!text) return null;

  const isoLikeMatch = text.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (isoLikeMatch) {
    const year = Number.parseInt(isoLikeMatch[1], 10);
    const month = Number.parseInt(isoLikeMatch[2], 10);
    const day = Number.parseInt(isoLikeMatch[3], 10);
    if (
      Number.isFinite(year)
      && Number.isFinite(month)
      && Number.isFinite(day)
      && month >= 1
      && month <= 12
      && day >= 1
      && day <= 31
    ) {
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
    return null;
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;

  const year = parsed.getUTCFullYear();
  const month = parsed.getUTCMonth() + 1;
  const day = parsed.getUTCDate();
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

type HijriParts = {
  day: number;
  monthIndex: number;
  year: number;
};

type ParsedHijriLabel = {
  day: number;
  monthLabel: string;
  year: number;
};

function parseHijriLabel(value: string | null | undefined): ParsedHijriLabel | null {
  const text = (value ?? '').trim();
  if (!text) return null;

  const match = text.match(/^\s*(\d{1,2})\s+(.+?)\s+(\d{1,4})\b/i);
  if (!match) return null;

  const day = Number.parseInt(match[1], 10);
  const year = Number.parseInt(match[3], 10);
  const monthLabel = match[2].replace(/\s+/g, ' ').trim();

  if (!Number.isFinite(day) || day < 1 || day > 30) return null;
  if (!Number.isFinite(year) || year <= 0) return null;
  if (!monthLabel) return null;

  return { day, monthLabel, year };
}

function formatPortalMonthHint(start: ParsedHijriLabel, end: ParsedHijriLabel): string {
  if (start.monthLabel === end.monthLabel && start.year === end.year) {
    return `${start.monthLabel} ${start.year}`;
  }
  if (start.year === end.year) {
    return `${start.monthLabel}/${end.monthLabel} ${start.year}`;
  }
  return `${start.monthLabel} ${start.year}/${end.monthLabel} ${end.year}`;
}

function normMonthName(value: string): string {
  return value.toLowerCase().replace(/[^a-z]/g, '');
}

function isHijriLeapYear(year: number): boolean {
  const cycleYear = ((year - 1) % 30) + 1;
  return [2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29].includes(cycleYear);
}

function hijriMonthLength(monthIndex: number, year: number): number {
  if (monthIndex === 11) return isHijriLeapYear(year) ? 30 : 29;
  return monthIndex % 2 === 0 ? 30 : 29;
}

function shiftHijri(parts: HijriParts, deltaDays: number): HijriParts {
  let day = parts.day;
  let monthIndex = parts.monthIndex;
  let year = parts.year;

  if (deltaDays >= 0) {
    let remaining = deltaDays;
    while (remaining > 0) {
      const monthLen = hijriMonthLength(monthIndex, year);
      if (day < monthLen) {
        day += 1;
      } else {
        day = 1;
        if (monthIndex === 11) {
          monthIndex = 0;
          year += 1;
        } else {
          monthIndex += 1;
        }
      }
      remaining -= 1;
    }
  } else {
    let remaining = -deltaDays;
    while (remaining > 0) {
      if (day > 1) {
        day -= 1;
      } else {
        if (monthIndex === 0) {
          monthIndex = 11;
          year -= 1;
        } else {
          monthIndex -= 1;
        }
        day = hijriMonthLength(monthIndex, year);
      }
      remaining -= 1;
    }
  }

  return { day, monthIndex, year };
}

function formatPredictedHijri(parts: HijriParts): string {
  const monthLabel = HIJRI_MONTHS[parts.monthIndex] ?? '';
  if (!monthLabel) return `${parts.day} ${parts.year} AH`;
  return `${parts.day} ${monthLabel} ${parts.year} AH`;
}

function buildMonthGrid(
  year: number,
  month: number,
  today: Date,
  dbRows: Map<number, PrayerTimeRow>,
  hijriRows: Map<number, string>,
): MonthDay[] {
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonth = new Date(year, month, 0);
  const daysInPrev = prevMonth.getDate();
  const cells: MonthDay[] = [];

  const makeCell = (d: Date, isCurrentMonth: boolean): MonthDay => {
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const key = `${dd}/${mm}/${d.getFullYear()}`;
    const isToday = d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate();
    const dbRow = isCurrentMonth ? (dbRows.get(d.getDate()) ?? null) : null;
    const hijriDate = isCurrentMonth ? (hijriRows.get(d.getDate()) ?? null) : null;
    const local = lookupTimetable(d);
    const portalHijri = isCurrentMonth ? (hijriDate ?? '') : '';

    let day: DayTimetable | null = local;
    if (dbRow && local) {
      day = {
        ...local,
        fajr: dbRow.fajr,
        sunrise: dbRow.sunrise,
        ishraq: dbRow.ishraq ?? local.ishraq,
        zawaal: dbRow.zawaal ?? local.zawaal,
        dhuhr: dbRow.zuhr,
        asr: dbRow.asr,
        maghrib: dbRow.maghrib,
        isha: dbRow.isha,
        iqFajr: dbRow.fajr_jamat ?? local.iqFajr,
        iqDhuhr: dbRow.zuhr_jamat ?? local.iqDhuhr,
        iqAsr: dbRow.asr_jamat ?? local.iqAsr,
        iqMaghrib: dbRow.maghrib_jamat ?? local.iqMaghrib,
        iqIsha: dbRow.isha_jamat ?? local.iqIsha,
        // Calendar chip Hijri must follow portal hijri_calendar rows for this month.
        hijri: portalHijri,
      };
    } else if (dbRow && !local) {
      day = {
        fajr: dbRow.fajr,
        sunrise: dbRow.sunrise,
        ishraq: dbRow.ishraq ?? '',
        zawaal: dbRow.zawaal ?? undefined,
        dhuhr: dbRow.zuhr,
        asr: dbRow.asr,
        maghrib: dbRow.maghrib,
        isha: dbRow.isha,
        jumuah: dbRow.jumu_ah_1,
        hijri: portalHijri,
        iqFajr: dbRow.fajr_jamat ?? '07:30',
        iqDhuhr: dbRow.zuhr_jamat ?? '13:00',
        iqAsr: dbRow.asr_jamat ?? '15:30',
        iqMaghrib: dbRow.maghrib_jamat ?? dbRow.maghrib,
        iqIsha: dbRow.isha_jamat ?? '20:00',
      };
    } else if (local && portalHijri) {
      day = {
        ...local,
        hijri: portalHijri,
      };
    } else if (local) {
      day = {
        ...local,
        hijri: portalHijri,
      };
    }

    return { date: d, key, day, dbRow, isToday, isFriday: d.getDay() === 5, isCurrentMonth };
  };

  for (let i = startOffset - 1; i >= 0; i--) {
    cells.push(makeCell(new Date(year, month - 1, daysInPrev - i), false));
  }
  for (let i = 1; i <= daysInMonth; i++) {
    cells.push(makeCell(new Date(year, month, i), true));
  }
  const remaining = cells.length % 7 === 0 ? 0 : 7 - (cells.length % 7);
  for (let i = 1; i <= remaining; i++) {
    cells.push(makeCell(new Date(year, month + 1, i), false));
  }
  return cells;
}

const isoOf = (date: Date) => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
const FRIDAY_COLUMN = 4;
/** The grid never grows past what fits beside large text. */
const limit = { maxFontSizeMultiplier: 1.25 } as const;

export type CalendarLink = {
  /** Year-month-day. */
  date: string;
  /** Marked in that day's timetable, for example "Asr". */
  prayer?: string;
  /** Different on every tap, so the same link works twice. */
  at?: string;
};

type Props = {
  today: Date;
  nightMode: boolean;
  /** Where another screen asked the calendar to open. */
  link?: CalendarLink | null;
  transliterateHijri: (hijri: string) => string;
  getHijriDayNum: (hijri: string) => string;
  getHijriMonthName: (hijri: string) => string;
  currentHijriMonthYearLabel?: string;
};

const NO_EVENTS: IslamicCalendarEventRow[] = [];

type DayCellProps = {
  cell: MonthDay;
  events: IslamicCalendarEventRow[];
  hijriDay: string;
  iso: string;
  isSelected: boolean;
  nightMode: boolean;
  onChoose: (iso: string) => void;
};

/** One date in the month. Memoised, so choosing a date redraws two of these and not all of them. */
const DayCell = React.memo(function DayCell({ cell, events, hijriDay, iso, isSelected, nightMode, onChoose }: DayCellProps) {
  const page = HOMEPAGE.page[nightMode ? 'dark' : 'light'];
  return (
    <Pressable
      accessibilityLabel={[
        `${DAY_NAMES[cell.date.getDay()]} ${cell.date.getDate()} ${MONTH_NAMES[cell.date.getMonth()]} ${cell.date.getFullYear()}`,
        hijriDay && `Hijri day ${hijriDay}`,
        cell.isToday && 'today',
        events.length > 0 && `${events.length} event${events.length === 1 ? '' : 's'}`,
      ].filter(Boolean).join(', ')}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected, disabled: !cell.isCurrentMonth }}
      disabled={!cell.isCurrentMonth}
      onPress={() => onChoose(iso)}
      style={[styles.cell, cell.isFriday && { backgroundColor: nightMode ? '#e6c67f12' : '#f3e7c480' }]}
    >
      {({ pressed }) => (
        <View style={[
          styles.day,
          cell.isToday && { borderColor: page.accent },
          isSelected && { backgroundColor: nightMode ? page.accent : Colors.forest, borderColor: nightMode ? page.accent : Colors.forest },
          isSelected && cell.isToday && styles.todayChosen,
          pressed && !isSelected && { backgroundColor: page.band },
        ]}>
          <Text {...limit} style={[
            styles.date,
            { color: cell.isCurrentMonth ? page.text : page.softText },
            !cell.isCurrentMonth && styles.dateOut,
            cell.isToday && { color: page.accent, fontFamily: Fonts.bold },
            isSelected && { color: nightMode ? Night.bg : '#ffffff' },
          ]}>{cell.date.getDate()}</Text>
          {cell.isCurrentMonth ? (
            <Text {...limit} style={[styles.hijriDay, { color: page.pinned }, isSelected && { color: nightMode ? '#1f3a30' : Colors.goldOnGreen }]}>{hijriDay || ' '}</Text>
          ) : null}
          {events.length > 0 ? (
            <View style={styles.marks}>
              {events.some((event) => event.event_type === 'important_date') ? <View style={[styles.diamond, { backgroundColor: isSelected ? Colors.goldOnGreen : nightMode ? Night.gold : Colors.gold }]} /> : null}
              {events.some((event) => event.event_type === 'masjid_event') ? <View style={[styles.dot, { backgroundColor: isSelected ? '#ffffff' : page.accent }]} /> : null}
            </View>
          ) : null}
        </View>
      )}
    </Pressable>
  );
});

export default function MonthlyCalendarSection({
  today,
  nightMode,
  link,
  transliterateHijri,
  getHijriDayNum,
  getHijriMonthName,
  currentHijriMonthYearLabel,
}: Props) {
  const router = useRouter();
  const { height: screenHeight, width: screenWidth, fontScale } = useWindowDimensions();
  const page = HOMEPAGE.page[nightMode ? 'dark' : 'light'];
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  /** The day whose times are shown, as year-month-day. */
  const [selectedIso, setSelectedIso] = useState(() => isoOf(today));
  const [markedPrayer, setMarkedPrayer] = useState<string | null>(null);
  const [dbRows, setDbRows] = useState<Map<number, PrayerTimeRow>>(new Map());
  const [hijriRows, setHijriRows] = useState<Map<number, string>>(new Map());
  const [loadedHijriMonthKey, setLoadedHijriMonthKey] = useState<string | null>(null);
  const [portalMonthHints, setPortalMonthHints] = useState<Map<string, string>>(new Map());
  const [portalYearHints, setPortalYearHints] = useState<Map<number, string>>(new Map());
  const [eventsByDate, setEventsByDate] = useState<Map<string, IslamicCalendarEventRow[]>>(new Map());
  const [calendarRefreshToken, setCalendarRefreshToken] = useState(0);
  const [dbLoading, setDbLoading] = useState(false);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear, setPickerYear] = useState(today.getFullYear());

  const scroller = useRef<ScrollView>(null);

  const resetCalendarDataAndReload = React.useCallback(() => {
    setDbRows(new Map());
    setLoadedHijriMonthKey(null);
    setEventsByDate(new Map());
    setCalendarRefreshToken((value) => value + 1);
  }, []);

  const handleOpenMasjidAnnouncement = React.useCallback((event: IslamicCalendarEventRow) => {
    const sourceAnnouncementId = event.source_announcement_id?.trim();
    if (!sourceAnnouncementId) {
      router.push('/(tabs)/events' as any);
      return;
    }

    router.push({
      pathname: '/(tabs)/events',
      params: {
        openAnnouncementId: sourceAnnouncementId,
        openAt: String(Date.now()),
      },
    } as any);
  }, [router]);

  const predictedHijriFromToday = React.useMemo(() => {
    const todayHijri = lookupTimetable(today)?.hijri ?? '';
    if (!todayHijri) return null;

    const day = Number.parseInt(getHijriDayNum(todayHijri), 10);
    const hMonthName = getHijriMonthName(todayHijri);
    const hMonthIndex = HIJRI_MONTH_ALIASES[normMonthName(hMonthName)] ?? -1;
    const hYearMatch = todayHijri.match(/\b(\d{4})\b/);
    const hYear = hYearMatch ? Number.parseInt(hYearMatch[1], 10) : NaN;

    if (!Number.isFinite(day) || day <= 0 || hMonthIndex < 0 || !Number.isFinite(hYear)) {
      return null;
    }

    const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());

    return (targetDate: Date): HijriParts => {
      const targetUtc = Date.UTC(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
      const diffDays = Math.round((targetUtc - todayUtc) / 86400000);
      return shiftHijri({ day, monthIndex: hMonthIndex, year: hYear }, diffDays);
    };
  }, [today, getHijriDayNum, getHijriMonthName]);

  const predictedHijriRowsForViewMonth = React.useMemo(() => {
    const fallback = new Map<number, string>();
    if (!predictedHijriFromToday) return fallback;

    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day += 1) {
      const predicted = predictedHijriFromToday(new Date(viewYear, viewMonth, day));
      fallback.set(day, formatPredictedHijri(predicted));
    }
    return fallback;
  }, [predictedHijriFromToday, viewYear, viewMonth]);

  const resolvedHijriRowsForViewMonth = React.useMemo(() => {
    const viewMonthKey = `${viewYear}-${viewMonth}`;
    const merged = new Map<number, string>(predictedHijriRowsForViewMonth);
    if (loadedHijriMonthKey === viewMonthKey && hijriRows.size > 0) {
      hijriRows.forEach((value, day) => merged.set(day, value));
    }
    return merged;
  }, [viewYear, viewMonth, predictedHijriRowsForViewMonth, loadedHijriMonthKey, hijriRows]);

  const currentGrid = React.useMemo(
    () => {
      return buildMonthGrid(viewYear, viewMonth, today, dbRows, resolvedHijriRowsForViewMonth);
    },
    [viewYear, viewMonth, today, dbRows, resolvedHijriRowsForViewMonth]
  );

  const getHijriYearHint = React.useCallback((year: number) => {
    const portalYearHint = portalYearHints.get(year);
    if (portalYearHint) return portalYearHint;

    if (predictedHijriFromToday) {
      const jan = predictedHijriFromToday(new Date(year, 0, 1));
      const dec = predictedHijriFromToday(new Date(year, 11, 1));
      if (jan.year !== dec.year) return `${jan.year}/${dec.year} AH`;
      return `${jan.year} AH`;
    }

    const jan = lookupTimetable(new Date(year, 0, 1))?.hijri ?? '';
    const dec = lookupTimetable(new Date(year, 11, 1))?.hijri ?? '';
    const janMatch = jan.match(/\b(\d{4})\b/);
    const decMatch = dec.match(/\b(\d{4})\b/);
    const janYear = janMatch ? janMatch[1] : '';
    const decYear = decMatch ? decMatch[1] : '';
    if (!janYear && !decYear) return '';
    if (janYear && decYear && janYear !== decYear) return `${janYear}/${decYear} AH`;
    return `${janYear || decYear} AH`;
  }, [predictedHijriFromToday, portalYearHints]);

  const pickerYearHijri = React.useMemo(() => getHijriYearHint(pickerYear), [getHijriYearHint, pickerYear]);

  const getHijriMonthHint = React.useCallback((year: number, month: number) => {
    const portalMonthHint = portalMonthHints.get(`${year}-${month}`);
    if (portalMonthHint) return portalMonthHint;

    const daysInMonth = new Date(year, month + 1, 0).getDate();

    if (predictedHijriFromToday) {
      const start = predictedHijriFromToday(new Date(year, month, 1));
      const end = predictedHijriFromToday(new Date(year, month, daysInMonth));

      const startMonth = HIJRI_MONTHS[start.monthIndex];
      const endMonth = HIJRI_MONTHS[end.monthIndex];
      if (start.monthIndex === end.monthIndex && start.year === end.year) {
        return `${startMonth} ${start.year}`;
      }
      if (start.year === end.year) {
        return `${startMonth}/${endMonth} ${start.year}`;
      }
      return `${startMonth} ${start.year}/${endMonth} ${end.year}`;
    }

    const startSample = lookupTimetable(new Date(year, month, 1))?.hijri ?? '';
    const endSample = lookupTimetable(new Date(year, month, daysInMonth))?.hijri ?? '';

    const startMonth = startSample ? getHijriMonthName(startSample) : '';
    const startYearMatch = startSample.match(/\b(\d{4})\b/);
    const startYear = startYearMatch ? startYearMatch[1] : '';

    const endMonth = endSample ? getHijriMonthName(endSample) : '';
    const endYearMatch = endSample.match(/\b(\d{4})\b/);
    const endYear = endYearMatch ? endYearMatch[1] : '';

    if (!startMonth && !endMonth) return 'Hijri n/a';

    const leftMonth = startMonth || endMonth;
    const leftYear = startYear || endYear;
    const rightMonth = endMonth || startMonth;
    const rightYear = endYear || startYear;

    if (leftMonth === rightMonth && leftYear === rightYear) {
      return `${leftMonth}${leftYear ? ` ${leftYear}` : ''}`;
    }
    if (leftYear && rightYear && leftYear === rightYear) {
      return `${leftMonth}/${rightMonth} ${leftYear}`;
    }
    return `${leftMonth}${leftYear ? ` ${leftYear}` : ''}/${rightMonth}${rightYear ? ` ${rightYear}` : ''}`;
  }, [getHijriMonthName, predictedHijriFromToday, portalMonthHints]);

  useEffect(() => {
    if (!showMonthPicker) return;

    const year = pickerYear;
    if (portalYearHints.has(year)) return;

    let cancelled = false;

    getHijriCalendarForYearCached(year)
      .then((yearRows) => {
        if (cancelled) return;

        const allMonths = Array.from({ length: 12 }, (_, idx) => {
          const monthNumber = idx + 1;
          return yearRows
            .filter((row) => row.gregorian_month === monthNumber)
            .sort((a, b) => a.gregorian_day - b.gregorian_day);
        });

        const nextMonthHints = new Map(portalMonthHints);
        let firstSeen: ParsedHijriLabel | null = null;
        let lastSeen: ParsedHijriLabel | null = null;

        allMonths.forEach((rows, monthIndex) => {
          if (!Array.isArray(rows) || rows.length === 0) return;

          const sorted = [...rows].sort((a, b) => a.gregorian_day - b.gregorian_day);
          const parsedRows = sorted
            .map((row) => parseHijriLabel(row.hijri_date))
            .filter((row): row is ParsedHijriLabel => Boolean(row));

          if (parsedRows.length === 0) return;

          const first = parsedRows[0];
          const last = parsedRows[parsedRows.length - 1];

          if (!firstSeen) firstSeen = first;
          lastSeen = last;

          nextMonthHints.set(`${year}-${monthIndex}`, formatPortalMonthHint(first, last));
        });

        if (nextMonthHints.size !== portalMonthHints.size) {
          setPortalMonthHints(nextMonthHints);
        }

        if (firstSeen && lastSeen) {
          const firstSeenYear = (firstSeen as ParsedHijriLabel).year;
          const lastSeenYear = (lastSeen as ParsedHijriLabel).year;
          const nextYearHints = new Map(portalYearHints);
          if (firstSeenYear === lastSeenYear) {
            nextYearHints.set(year, `${firstSeenYear} AH`);
          } else {
            nextYearHints.set(year, `${firstSeenYear}/${lastSeenYear} AH`);
          }
          setPortalYearHints(nextYearHints);
        }
      })
      .catch(() => {
        // Keep local fallback hints when portal month-hint prefetch fails.
      });

    return () => {
      cancelled = true;
    };
  }, [showMonthPicker, pickerYear, portalMonthHints, portalYearHints]);

  // ── Moving around ──
  const showMonth = React.useCallback((year: number, month: number) => {
    setViewYear(year);
    setViewMonth(month);
    resetCalendarDataAndReload();
  }, [resetCalendarDataAndReload]);

  /** Shows a month and chooses a day in it: today when it is in that month, otherwise the first. */
  const openMonth = React.useCallback((year: number, month: number) => {
    const isThisMonth = year === today.getFullYear() && month === today.getMonth();
    setSelectedIso(isoOf(isThisMonth ? today : new Date(year, month, 1)));
    setMarkedPrayer(null);
    showMonth(year, month);
  }, [showMonth, today]);
  const moveMonth = (by: number) => {
    const target = new Date(viewYear, viewMonth + by, 1);
    openMonth(target.getFullYear(), target.getMonth());
  };
  const chooseDay = React.useCallback((iso: string) => {
    setSelectedIso(iso);
    setMarkedPrayer(null);
  }, []);
  const goToToday = React.useCallback(() => {
    openMonth(today.getFullYear(), today.getMonth());
    scroller.current?.scrollTo({ y: 0, animated: true });
  }, [openMonth, today]);

  // Coming back keeps the chosen day. Only a new day starts the calendar again from today.
  const lastDay = useRef(isoOf(today));
  useFocusEffect(
    React.useCallback(() => {
      const now = new Date();
      if (lastDay.current !== isoOf(now)) {
        lastDay.current = isoOf(now);
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
        setSelectedIso(isoOf(now));
        setMarkedPrayer(null);
      }
      setCalendarRefreshToken((value) => value + 1);
      return () => setShowMonthPicker(false);
    }, [])
  );

  // Opened from a prayer on the homepage.
  const linkDate = link?.date;
  const linkPrayer = link?.prayer;
  const linkAt = link?.at;
  const [linkReady, setLinkReady] = useState(false);
  useEffect(() => {
    const [year, month, day] = (linkDate ?? '').split('-').map(Number);
    if (!year || !month || !day) return;
    lastDay.current = isoOf(new Date());
    setSelectedIso(isoOf(new Date(year, month - 1, day)));
    setMarkedPrayer(linkPrayer ?? null);
    showMonth(year, month - 1);
    setLinkReady(true);
  }, [linkAt, linkDate, linkPrayer, showMonth]);

  useEffect(() => {
    let left = false;
    setDbLoading(true);
    setSyncError(null);
    Promise.allSettled([
      fetchPrayerTimesForMonth(viewMonth + 1),
      getHijriCalendarForMonthCached(viewYear, viewMonth + 1),
      fetchIslamicCalendarEventsForMonth(viewYear, viewMonth + 1),
    ])
      .then((results) => {
        if (left) return;
        const rowsResult = results[0];
        const hijriResult = results[1];
        const eventsResult = results[2];

        const rows = rowsResult.status === 'fulfilled' ? rowsResult.value : [];
        const hijri = hijriResult.status === 'fulfilled' ? hijriResult.value : [];
        const monthEvents = eventsResult.status === 'fulfilled' ? eventsResult.value : [];

        if (rowsResult.status === 'rejected') {
          console.error('[MonthlyCalendarSection] Prayer times sync failed', {
            viewMonth: viewMonth + 1,
            reason: rowsResult.reason,
          });
        }

        if (hijriResult.status === 'rejected') {
          console.error('[MonthlyCalendarSection] Hijri calendar sync failed', {
            viewYear,
            viewMonth: viewMonth + 1,
            reason: hijriResult.reason,
          });
        }

        if (eventsResult.status === 'rejected') {
          console.warn('[MonthlyCalendarSection] Events feed unavailable for this session', {
            viewYear,
            viewMonth: viewMonth + 1,
            reason: eventsResult.reason,
          });
        }

        const prayerMap = new Map<number, PrayerTimeRow>();
        rows.forEach((r) => prayerMap.set(r.day, r));

        const hijriMap = new Map<number, string>();
        hijri.forEach((r) => hijriMap.set(r.gregorian_day, r.hijri_date));

        const expectedDaysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
        if (hijriResult.status !== 'fulfilled') {
          setSyncError('The Hijri dates could not be loaded. Please try refresh.');
        } else if (hijriMap.size !== expectedDaysInMonth) {
          if (predictedHijriFromToday) {
            setSyncError(null);
          } else {
            setSyncError('Some Hijri dates are missing for this month.');
          }
        } else {
          setSyncError(null);
        }

        const eventMap = new Map<string, IslamicCalendarEventRow[]>();
        monthEvents.forEach((event) => {
          const isoDate = extractIsoDateFromLinkedGregorianDate(event.linked_gregorian_date);
          if (!isoDate) return;

          const dateEvents = eventMap.get(isoDate) ?? [];

          const duplicateIndex = dateEvents.findIndex((existing) => {
            if (existing.event_type !== event.event_type) return false;

            if (event.event_type === 'masjid_event') {
              const existingAnnouncementId = (existing.source_announcement_id ?? '').trim();
              const nextAnnouncementId = (event.source_announcement_id ?? '').trim();
              if (existingAnnouncementId && nextAnnouncementId) {
                return existingAnnouncementId === nextAnnouncementId;
              }
              return existing.title.trim().toLowerCase() === event.title.trim().toLowerCase();
            }

            return existing.id === event.id;
          });

          if (duplicateIndex >= 0) {
            const existing = dateEvents[duplicateIndex];
            const existingNotes = (existing.notes ?? '').trim();
            const incomingNotes = (event.notes ?? '').trim();
            const incomingLooksCleaner = incomingNotes.length > existingNotes.length
              && !(incomingNotes.startsWith('[') && incomingNotes.endsWith(']'));
            if (incomingLooksCleaner) {
              dateEvents[duplicateIndex] = event;
            }
          } else {
            dateEvents.push(event);
          }

          eventMap.set(isoDate, dateEvents);
        });

        setDbRows(prayerMap);
        setHijriRows(hijriMap);
        // The portal's own spelling of the Hijri month, in the heading and in "Select month".
        const [start, end] = [parseHijriLabel(hijriMap.get(1)), parseHijriLabel(hijriMap.get(expectedDaysInMonth))];
        if (start && end) setPortalMonthHints((hints) => new Map(hints).set(`${viewYear}-${viewMonth}`, formatPortalMonthHint(start, end)));
        setLoadedHijriMonthKey(`${viewYear}-${viewMonth}`);
        setEventsByDate(eventMap);
        setDbLoading(false);
      });
    return () => { left = true; };
  }, [viewMonth, viewYear, calendarRefreshToken, predictedHijriFromToday]);

  const selectedDay = currentGrid.find((cell) => cell.isCurrentMonth && isoOf(cell.date) === selectedIso) ?? null;
  const showsToday = selectedIso === isoOf(today) && viewYear === today.getFullYear() && viewMonth === today.getMonth();

  const handleManualRefresh = React.useCallback(() => {
    if (manualRefreshing) return;

    setManualRefreshing(true);
    setSyncError(null);

    void forceRefreshHijriCalendarYearCache(viewYear)
      .catch(() => {
        setSyncError('Refresh failed. Please try again.');
      })
      .finally(() => {
        resetCalendarDataAndReload();
        setManualRefreshing(false);
      });
  }, [manualRefreshing, resetCalendarDataAndReload, viewYear]);

  const firstWithHijri = currentGrid.find((c) => c.isCurrentMonth && c.day?.hijri);
  const isViewingCurrentGregorianMonth =
    viewYear === today.getFullYear() && viewMonth === today.getMonth();
  const forcedCurrentMonthHijriLabel = isViewingCurrentGregorianMonth
    ? (currentHijriMonthYearLabel?.trim() ?? '')
    : '';
  const fallbackMonthStartHijri = lookupTimetable(new Date(viewYear, viewMonth, 1))?.hijri ?? '';
  const fallbackMonthHint = getHijriMonthHint(viewYear, viewMonth);
  const fallbackMonthHintLabel = fallbackMonthHint === 'Hijri n/a' ? '' : fallbackMonthHint;
  const fallbackMonthHintWithAh = fallbackMonthHintLabel
    ? (fallbackMonthHintLabel.includes('AH') ? fallbackMonthHintLabel : `${fallbackMonthHintLabel} AH`)
    : '';

  const headerHijriLabel = fallbackMonthHintWithAh
    ? fallbackMonthHintWithAh
    : firstWithHijri?.day
    ? (() => {
        const month = getHijriMonthName(firstWithHijri.day.hijri);
        const m = firstWithHijri.day.hijri.match(/\b(\d{4})\b/);
        return month ? `${month}${m ? ` ${m[1]} AH` : ''}` : '';
      })()
    : forcedCurrentMonthHijriLabel
      ? forcedCurrentMonthHijriLabel
    : fallbackMonthStartHijri
      ? (() => {
          const month = getHijriMonthName(fallbackMonthStartHijri);
          const m = fallbackMonthStartHijri.match(/\b(\d{4})\b/);
          return month ? `${month}${m ? ` ${m[1]} AH` : ''}` : '';
        })()
      : fallbackMonthHintLabel;

  const [stableHeaderHijriLabel, setStableHeaderHijriLabel] = React.useState('');
  useEffect(() => {
    if (headerHijriLabel) {
      setStableHeaderHijriLabel(headerHijriLabel);
    }
  }, [headerHijriLabel]);

  const visibleHeaderHijriLabel = headerHijriLabel || stableHeaderHijriLabel;

  const weeks = Array.from({ length: currentGrid.length / 7 }, (_, i) => currentGrid.slice(i * 7, i * 7 + 7));
  const monthEvents = [...eventsByDate.values()].flat();
  const hasIslamicDates = monthEvents.some((event) => event.event_type === 'important_date');
  const hasMasjidEvents = monthEvents.some((event) => event.event_type === 'masjid_event');
  const button = { backgroundColor: page.card, borderColor: page.cardLine };
  const note = manualRefreshing ? 'Refreshing…' : syncError;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { backgroundColor: page.background, borderBottomColor: page.line }]}>
        <View style={styles.titleRow}>
          <View style={styles.titleWords}>
            <Text {...limit} accessibilityRole="header" adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1} style={[styles.title, { color: nightMode ? page.text : Colors.forest }]}>
              {`${MONTH_NAMES[viewMonth]} ${viewYear}`}
            </Text>
          </View>
          <Pressable accessibilityLabel="Previous month" accessibilityRole="button" onPress={() => moveMonth(-1)} style={({ pressed }) => [styles.arrow, button, pressed && styles.pressed]}>
            <ChevronLeft color={page.accent} size={22} strokeWidth={2} />
          </Pressable>
          <Pressable accessibilityLabel="Next month" accessibilityRole="button" onPress={() => moveMonth(1)} style={({ pressed }) => [styles.arrow, button, pressed && styles.pressed]}>
            <ChevronRight color={page.accent} size={22} strokeWidth={2} />
          </Pressable>
        </View>
        <View style={styles.hijriLine}>
          <Moon color={nightMode ? Night.gold : Colors.gold} size={15} strokeWidth={2} />
          <Text {...limit} adjustsFontSizeToFit minimumFontScale={0.75} numberOfLines={1} style={[styles.hijri, { color: page.softText }]}>{visibleHeaderHijriLabel || 'Loading the Hijri date…'}</Text>
        </View>
        <View style={styles.tools}>
          <Pressable
            accessibilityLabel={`Select month, ${MONTH_NAMES[viewMonth]} ${viewYear}`}
            accessibilityRole="button"
            onPress={() => { setPickerYear(viewYear); setShowMonthPicker(true); }}
            style={({ pressed }) => [styles.tool, button, pressed && styles.pressed]}
          >
            <CalendarDays color={page.accent} size={18} strokeWidth={1.75} />
            <Text {...limit} numberOfLines={1} style={[styles.toolText, { color: page.accent }]}>{screenWidth / Math.min(fontScale, 1.3) < 350 ? 'Month' : 'Select month'}</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Go to today"
            accessibilityRole="button"
            accessibilityState={{ disabled: showsToday }}
            disabled={showsToday}
            onPress={goToToday}
            style={({ pressed }) => [styles.tool, styles.toolToday, button, showsToday && styles.toolOff, pressed && styles.pressed]}
          >
            <Text {...limit} numberOfLines={1} style={[styles.toolText, styles.centre, { color: page.accent }]}>Today</Text>
          </Pressable>
          <Pressable
            accessibilityLabel={manualRefreshing ? 'Refreshing calendar' : 'Refresh calendar'}
            accessibilityRole="button"
            disabled={manualRefreshing}
            onPress={handleManualRefresh}
            style={({ pressed }) => [styles.arrow, button, (pressed || manualRefreshing) && styles.pressed]}
          >
            <RefreshCw color={page.accent} size={18} strokeWidth={1.75} />
          </Pressable>
        </View>
        {note ? <Text style={[styles.note, { color: manualRefreshing ? page.softText : nightMode ? '#dd9288' : Colors.error }]}>{note}</Text> : null}
      </View>

      <ScrollView ref={scroller} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.grid, { backgroundColor: page.sheet, borderColor: page.line }]}>
          <View style={[styles.weekDays, { borderBottomColor: page.line }]}>
            {DAY_LABELS.map((day, column) => (
              <View key={day} style={styles.weekDay}>
                <Text {...limit} style={[styles.weekDayText, { color: column === FRIDAY_COLUMN ? page.pinned : page.softText }]}>{day}</Text>
              </View>
            ))}
          </View>
          {weeks.map((week, row) => (
            <View key={isoOf(week[0].date)} style={[styles.week, row > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: page.line }]}>
              {week.map((cell) => {
                const iso = isoOf(cell.date);
                return (
                  <DayCell
                    key={iso}
                    cell={cell}
                    events={(cell.isCurrentMonth && eventsByDate.get(iso)) || NO_EVENTS}
                    hijriDay={cell.day?.hijri ? getHijriDayNum(cell.day.hijri) : ''}
                    iso={iso}
                    isSelected={cell.isCurrentMonth && iso === selectedIso}
                    nightMode={nightMode}
                    onChoose={chooseDay}
                  />
                );
              })}
            </View>
          ))}
        </View>

        <View style={styles.legend}>
          {([
            ['Today', { ...styles.legendBox, borderWidth: 1.5, borderColor: page.accent }],
            ['Jummah', { ...styles.legendBox, backgroundColor: nightMode ? '#e6c67f30' : Colors.goldSoft, borderColor: page.cardLine }],
            hasMasjidEvents && ['Masjid event', { ...styles.dot, backgroundColor: page.accent }],
            hasIslamicDates && ['Islamic date', { ...styles.diamond, backgroundColor: nightMode ? Night.gold : Colors.gold }],
          ] as ([string, object] | false)[]).map((entry) => entry && (
            <View key={entry[0]} style={styles.legendItem}>
              <View style={entry[1]} />
              <Text {...limit} style={[styles.legendText, { color: page.softText }]}>{entry[0]}</Text>
            </View>
          ))}
        </View>

        {selectedDay ? (
          <CalendarDay
            day={selectedDay}
            events={eventsByDate.get(selectedIso) ?? []}
            hijri={selectedDay.day?.hijri ? transliterateHijri(selectedDay.day.hijri) : ''}
            loading={dbLoading}
            markedPrayer={linkReady ? markedPrayer : null}
            nightMode={nightMode}
            onOpenAnnouncement={handleOpenMasjidAnnouncement}
          />
        ) : null}
      </ScrollView>

      <Modal animationType="fade" navigationBarTranslucent onRequestClose={() => setShowMonthPicker(false)} statusBarTranslucent transparent visible={showMonthPicker}>
        <View style={styles.pickerWrap}>
          <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setShowMonthPicker(false)} style={[StyleSheet.absoluteFill, styles.dim]} />
          <View accessibilityViewIsModal style={[styles.picker, { backgroundColor: page.sheet, maxHeight: screenHeight * 0.86 }]}>
            <View style={styles.pickerHead}>
              <Text {...limit} accessibilityRole="header" style={[styles.pickerTitle, { color: nightMode ? page.text : Colors.forest }]}>Select month</Text>
              <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setShowMonthPicker(false)} style={styles.pickerClose}>
                <X color={page.softText} size={22} strokeWidth={1.75} />
              </Pressable>
            </View>
            <View style={[styles.yearRow, { borderColor: page.line }]}>
              <Pressable accessibilityLabel="Previous year" accessibilityRole="button" onPress={() => setPickerYear((year) => year - 1)} style={styles.pickerClose}>
                <ChevronLeft color={page.accent} size={22} strokeWidth={2} />
              </Pressable>
              <View style={styles.yearWords}>
                <Text {...limit} style={[styles.year, { color: page.text }]}>{pickerYear}</Text>
                {pickerYearHijri ? <Text {...limit} style={[styles.monthHijri, { color: page.softText }]}>{pickerYearHijri}</Text> : null}
              </View>
              <Pressable accessibilityLabel="Next year" accessibilityRole="button" onPress={() => setPickerYear((year) => year + 1)} style={styles.pickerClose}>
                <ChevronRight color={page.accent} size={22} strokeWidth={2} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.months} showsVerticalScrollIndicator={false}>
              {[0, 3, 6, 9].map((start) => (
                <View key={start} style={styles.monthRow}>
                  {[start, start + 1, start + 2].map((month) => {
                    const chosen = pickerYear === viewYear && month === viewMonth;
                    return (
                      <Pressable
                        key={month}
                        accessibilityRole="button"
                        accessibilityState={{ selected: chosen }}
                        onPress={() => { openMonth(pickerYear, month); setShowMonthPicker(false); }}
                        style={({ pressed }) => [styles.month, button, chosen && { backgroundColor: Colors.forest, borderColor: Colors.forest }, pressed && styles.pressed]}
                      >
                        <Text {...limit} style={[styles.monthName, { color: chosen ? '#ffffff' : page.text }]}>{MONTH_NAMES[month].slice(0, 3)}</Text>
                        <Text {...limit} style={[styles.monthHijri, { color: chosen ? Colors.goldOnGreen : page.softText }]}>{getHijriMonthHint(pickerYear, month).replace('/', ' / ')}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleWords: { flex: 1 },
  title: { fontFamily: Fonts.heading, fontSize: 24, lineHeight: 31, includeFontPadding: false },
  hijriLine: { marginTop: -12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  hijri: { fontFamily: Fonts.medium, flex: 1, fontSize: 14, lineHeight: 20 },
  arrow: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1 },
  tools: { flexDirection: 'row', gap: 8 },
  tool: { flex: 1.5, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 13, borderRadius: Radius.md, borderWidth: 1 },
  toolToday: { flex: 1 },
  toolOff: { opacity: 0.45 },
  toolText: { fontFamily: Fonts.semibold, flex: 1, fontSize: 15, lineHeight: 20 },
  centre: { textAlign: 'center' },
  note: { fontSize: 14, lineHeight: 19 },
  pressed: { opacity: 0.6 },
  content: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 24 },
  grid: { borderRadius: Radius.lg, borderWidth: 1, overflow: 'hidden' },
  weekDays: { flexDirection: 'row', borderBottomWidth: 1 },
  weekDay: { flex: 1, paddingVertical: 7 },
  weekDayText: { fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, padding: 2 },
  day: { height: 52, alignItems: 'stretch', justifyContent: 'center', borderRadius: Radius.sm, borderWidth: 1.5, borderColor: 'transparent' },
  todayChosen: { borderColor: Colors.goldOnGreen },
  date: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 22, textAlign: 'center', fontVariant: ['lining-nums', 'tabular-nums'] },
  dateOut: { fontFamily: Fonts.regular, fontSize: 15, opacity: 0.6 },
  hijriDay: { fontFamily: Fonts.medium, fontSize: 12.5, lineHeight: 16, textAlign: 'center', fontVariant: ['lining-nums', 'tabular-nums'] },
  marks: { position: 'absolute', top: 4, right: 1, gap: 3, alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  diamond: { width: 6.5, height: 6.5, transform: [{ rotate: '45deg' }] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 11, rowGap: 4, paddingHorizontal: 4, paddingTop: 9 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 13, lineHeight: 18, paddingRight: 3 },
  legendBox: { width: 13, height: 13, borderRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  dim: { backgroundColor: '#04100b80' },
  pickerWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16 },
  picker: { width: '100%', maxWidth: 440, borderRadius: Radius.xl, overflow: 'hidden' },
  pickerHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 6, paddingTop: 6 },
  pickerTitle: { fontFamily: Fonts.heading, flex: 1, fontSize: 21, lineHeight: 28 },
  pickerClose: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  yearRow: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, borderTopWidth: 1, borderBottomWidth: 1 },
  yearWords: { flex: 1, paddingVertical: 6 },
  year: { fontFamily: Fonts.bold, fontSize: 19, lineHeight: 25, textAlign: 'center' },
  months: { padding: 12, gap: 8 },
  monthRow: { flexDirection: 'row', gap: 8 },
  month: { flex: 1, minHeight: 82, justifyContent: 'center', gap: 2, paddingHorizontal: 5, paddingVertical: 7, borderRadius: Radius.md, borderWidth: 1 },
  monthName: { fontFamily: Fonts.semibold, fontSize: 16.5, lineHeight: 22, textAlign: 'center' },
  monthHijri: { fontSize: 12.5, lineHeight: 16, textAlign: 'center' },
});
