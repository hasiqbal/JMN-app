import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import type { MonthDay } from '@/components/prayer/MonthlyCalendarSection';
import { Text } from '@/components/ui/Text';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { Colors, Fonts, Radius } from '@/constants/theme';
import type { IslamicCalendarEventRow } from '@/services/contentService';
import { nextJamaatChange } from '@/services/jamaatChanges';
import { isBST } from '@/services/prayerService';

type Props = {
  day: MonthDay;
  events: IslamicCalendarEventRow[];
  hijri: string;
  loading: boolean;
  /** The prayer to point out, when the calendar was opened from it. */
  markedPrayer: string | null;
  nightMode: boolean;
  onOpenAnnouncement: (event: IslamicCalendarEventRow) => void;
};

const { board } = HOMEPAGE;
const limit = { maxFontSizeMultiplier: 1.3 } as const;

const toMinutes = (clock?: string | null) => {
  const match = /^(\d{1,2}):(\d{2})/.exec(clock ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
const toClock = (minutes: number) => {
  const day = 24 * 60;
  const value = ((minutes % day) + day) % day;
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
};
const shift = (clock: string | undefined, by: number) => {
  const minutes = toMinutes(clock);
  return minutes === null ? '--:--' : toClock(minutes + by);
};
/** Halfway from Fajr to Maghrib. */
const midday = (fajr: string, maghrib: string) => {
  const [from, to] = [toMinutes(fajr), toMinutes(maghrib)];
  return from === null || to === null ? '--:--' : toClock(Math.round((from + to) / 2));
};

/** One day's times, changes and events, under the month. */
export function CalendarDay({ day: cell, events, hijri, loading, markedPrayer, nightMode, onOpenAnnouncement }: Props) {
  const page = HOMEPAGE.page[nightMode ? 'dark' : 'light'];
  const { day, dbRow, date, isFriday, isToday } = cell;

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!isToday) return undefined;
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, [isToday]);

  const time = date.getTime();
  const changes = React.useMemo(() => {
    const noon = new Date(time);
    noon.setHours(12);
    return ['Fajr', 'Dhuhr', 'Asr', 'Isha'].flatMap((prayer) => {
      const change = nextJamaatChange(prayer, noon);
      return change ? [{ prayer: prayer === 'Dhuhr' && isFriday ? 'Jummah' : prayer, ...change }] : [];
    });
  }, [isFriday, time]);

  const title = date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
  const heading = (
    <View style={styles.heading}>
      <View style={styles.headingLine}>
        <Text {...limit} accessibilityRole="header" style={[styles.title, { color: nightMode ? page.text : Colors.forest }]}>{title}</Text>
        {isToday ? <View style={styles.badge}><Text {...limit} style={styles.badgeText}>Today</Text></View> : null}
      </View>
      {hijri ? <Text {...limit} style={[styles.hijri, { color: page.softText }]}>{hijri}</Text> : null}
    </View>
  );

  if (!day) {
    return (
      <View style={styles.wrap}>
        {heading}
        <Text style={[styles.body, { color: page.softText }]}>{loading ? 'Loading the prayer times…' : 'The prayer times for this day are not available yet.'}</Text>
      </View>
    );
  }

  const jummah = isFriday
    ? [dbRow?.jumu_ah_1 ?? (isBST(date) ? '13:30' : '12:45'), dbRow?.jumu_ah_2 ?? (isBST(date) ? '14:30' : '13:30')]
    : null;
  const prayers: { key: string; label: string; begins: string; jamaats: string[]; note?: string }[] = [
    { key: 'Fajr', label: 'Fajr', begins: day.fajr, jamaats: [day.iqFajr], note: 'Nafl forbidden after Fajr until Ishraq.' },
    { key: 'Sunrise', label: 'Sunrise', begins: day.sunrise, jamaats: [], note: 'Nafl forbidden until Ishraq.' },
    { key: 'Dhuhr', label: jummah ? 'Jummah' : 'Dhuhr', begins: day.dhuhr, jamaats: jummah ?? [day.iqDhuhr] },
    { key: 'Asr', label: 'Asr', begins: day.asr, jamaats: [day.iqAsr], note: 'Avoid delaying Asr; prayer time ends 20 mins before Maghrib.' },
    { key: 'Maghrib', label: 'Maghrib', begins: day.maghrib, jamaats: [day.iqMaghrib] },
    { key: 'Isha', label: 'Isha', begins: day.isha, jamaats: [day.iqIsha] },
  ];
  const others = [
    { label: 'Ishraq', time: day.ishraq || '--:--', note: 'A blessed optional prayer after sunrise, following the Sunnah.' },
    { label: 'Duha', time: shift(day.sunrise, 55), note: 'Recommended time for the optional Duha prayer, a sunnah prayer with great rewards.' },
    { label: 'ad-Duha al-Kubra', time: midday(day.fajr, day.maghrib), note: 'Islamic Midday: midpoint between Fajr and Maghrib.' },
    { label: 'Zawal', time: day.zawaal ?? shift(day.dhuhr, -15), note: 'Prayer forbidden until Dhuhr begins.' },
  ];

  // The same "Now" as the homepage: nothing between Ishraq and Dhuhr.
  const minutes = now.getHours() * 60 + now.getMinutes();
  const started = (clock: string) => (toMinutes(clock) ?? Infinity) <= minutes;
  const noPrayer = started(day.sunrise) && !started(day.dhuhr);
  const current = !isToday || noPrayer ? null : [...prayers].reverse().find((row) => row.key !== 'Sunrise' && started(row.begins))?.key;

  const islamicDates = events.filter((event) => event.event_type === 'important_date').sort((a, b) => priority(a) - priority(b) || a.title.localeCompare(b.title));
  const masjidEvents = events.filter((event) => event.event_type === 'masjid_event').sort((a, b) => a.title.localeCompare(b.title));
  const heads = [styles.head, { color: nightMode ? page.softText : board.headings }];

  return (
    <View style={styles.wrap}>
      {heading}
      <View style={[styles.table, nightMode && { backgroundColor: page.card }]}>
        <View style={styles.headRow}>
          <Text {...limit} style={[heads, styles.name]}>Prayer</Text>
          <Text {...limit} style={[heads, styles.column]}>Begins</Text>
          <Text {...limit} style={[heads, styles.column]}>Jamaat</Text>
        </View>
        <View style={[styles.rows, { backgroundColor: nightMode ? page.sheet : board.ivory }]}>
          {prayers.map((row, index) => {
            const isCurrent = current === row.key;
            const marked = markedPrayer === row.key;
            const ink = isCurrent ? '#ffffff' : marked ? board.ink : nightMode ? page.text : board.ink;
            const soft = isCurrent ? '#d6e2dc' : marked ? board.softInk : page.softText;
            const quiet = row.key === 'Sunrise';
            return (
              <View
                key={row.key}
                accessible
                accessibilityLabel={`${row.label}${isCurrent ? ', now' : ''}. Begins ${row.begins}${row.jamaats.length ? `. Jamaat ${row.jamaats.join(' and ')}` : ''}. ${row.note ?? ''}`}
                style={[
                  styles.row,
                  index > 0 && { borderTopWidth: 1, borderTopColor: nightMode ? page.line : board.line },
                  marked && styles.marked,
                  isCurrent && styles.current,
                  marked && isCurrent && styles.markedCurrent,
                ]}
              >
                <View style={styles.rowLine}>
                <Text {...limit} style={[styles.prayer, styles.name, quiet && styles.quiet, { color: quiet && !marked ? soft : ink }]}>{isCurrent ? `${row.label} · now` : row.label}</Text>
                <Text {...limit} style={[styles.time, styles.column, quiet && styles.quiet, { color: quiet && !marked ? soft : ink }]}>{row.begins}</Text>
                <View style={styles.column}>
                  {row.jamaats.map((jamaat) => <Text {...limit} key={jamaat} style={[styles.time, { color: ink }]}>{jamaat}</Text>)}
                </View>
                </View>
                {row.note ? <Text {...limit} style={[styles.guidance, { color: soft }]}>{row.note}</Text> : null}
              </View>
            );
          })}
        </View>
      </View>

      <Section page={page} title="Other times">
        {others.map((row, index) => (
          <View key={row.label} accessible style={[styles.other, index > 0 && { borderTopWidth: 1, borderTopColor: page.line }]}>
            <View style={styles.name}>
              <Text {...limit} style={[styles.otherName, { color: page.text }]}>{row.label}</Text>
              <Text {...limit} style={[styles.guidance, { color: page.softText }]}>{row.note}</Text>
            </View>
            <Text {...limit} style={[styles.otherTime, { color: page.text }]}>{row.time}</Text>
          </View>
        ))}
      </Section>

      {changes.length > 0 ? (
        <Section page={page} title="Upcoming Jamaat changes">
          {changes.map((change, index) => (
            <View key={change.prayer} accessible style={[styles.other, index > 0 && { borderTopWidth: 1, borderTopColor: page.line }]}>
              <View style={styles.name}>
                <Text {...limit} style={[styles.otherName, { color: page.text }]}>{change.prayer}</Text>
                <Text {...limit} style={[styles.guidance, { color: page.softText }]}>
                  {change.date.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')}
                </Text>
              </View>
              <Text {...limit} style={[styles.changeTimes, { color: page.text }]}>{`From ${change.from}\nto ${change.to}`}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      <Section page={page} title="Events">
        {islamicDates.length + masjidEvents.length === 0 ? (
          <Text style={[styles.body, { color: page.softText }]}>Nothing listed for this day.</Text>
        ) : [...islamicDates, ...masjidEvents].map((event, index) => {
          const about = [event.event_type === 'masjid_event' ? 'Masjid event' : 'Islamic date', event.field_label, event.region].filter(Boolean).join(' · ');
          const words = (
            <>
              <Text style={[styles.otherName, { color: page.text }]}>{event.title}</Text>
              <Text style={[styles.guidance, { color: page.softText }]}>{about}</Text>
              {event.notes ? <Text style={[styles.body, { color: page.text }]}>{event.notes}</Text> : null}
            </>
          );
          const line = [styles.event, index > 0 && { borderTopWidth: 1, borderTopColor: page.line }];
          return event.event_type === 'masjid_event' && event.source_announcement_id ? (
            <Pressable key={event.id} accessibilityHint="Opens the announcement" accessibilityRole="button" onPress={() => onOpenAnnouncement(event)} style={({ pressed }) => [line, styles.eventLink, pressed && styles.pressed]}>
              <View style={styles.name}>{words}</View>
              <ChevronRight color={page.accent} size={21} strokeWidth={1.75} />
            </Pressable>
          ) : <View key={event.id} style={line}>{words}</View>;
        })}
      </Section>
    </View>
  );
}

const PROPHET = ['prophet muhammad', 'muhammad', 'messenger of allah', 'rasulullah', 'mawlid', 'milad', 'birth of the messenger', 'nabi'];
const COMPANIONS = [
  'sahaba', 'sahabi', 'ahlul bayt', 'ahl al-bayt', 'ahlulbait', 'sayyiduna', 'abu bakr', 'umar ibn', 'uthman ibn', 'ali ibn',
  'hasan ibn', 'hussain ibn', 'fatima', 'aisha', 'khadija',
];
/** The Prophet ﷺ first, then his family and Companions, then all others. */
function priority(event: IslamicCalendarEventRow): number {
  const text = [event.title, event.field_label, event.notes, event.region].filter(Boolean).join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (PROPHET.some((word) => text.includes(word))) return 0;
  return COMPANIONS.some((word) => text.includes(word)) ? 1 : 2;
}

function Section({ title, page, children }: { title: string; page: { text: string; sheet: string; line: string }; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text {...limit} accessibilityRole="header" style={[styles.sectionTitle, { color: page.text }]}>{title}</Text>
      <View style={[styles.sectionBody, { backgroundColor: page.sheet, borderColor: page.line }]}>{children}</View>
    </View>
  );
}

const numbers = { fontVariant: ['lining-nums' as const, 'tabular-nums' as const] };
const styles = StyleSheet.create({
  wrap: { marginTop: 18, gap: 16 },
  heading: { paddingHorizontal: 4 },
  headingLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: Fonts.heading, flex: 1, fontSize: 21, lineHeight: 28 },
  hijri: { fontFamily: Fonts.medium, fontSize: 14.5, lineHeight: 20 },
  badge: { flexShrink: 0, width: 62, paddingVertical: 3, borderRadius: 5, backgroundColor: Colors.primary },
  badgeText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  body: { fontSize: 15.5, lineHeight: 23, paddingVertical: 10 },
  table: { marginTop: -6, padding: 6, paddingTop: 0, borderRadius: Radius.lg, backgroundColor: Colors.forest },
  headRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 12 },
  head: { fontFamily: Fonts.semibold, fontSize: 13, lineHeight: 18 },
  rows: { borderRadius: Radius.sm, overflow: 'hidden' },
  rowLine: { flexDirection: 'row', alignItems: 'flex-start' },
  row: { paddingVertical: 9, paddingHorizontal: 12 },
  name: { flex: 1 },
  column: { width: 78, textAlign: 'right' },
  prayer: { fontFamily: Fonts.semibold, fontSize: 17.5, lineHeight: 24 },
  quiet: { fontFamily: Fonts.medium },
  time: { fontFamily: Fonts.bold, fontSize: 18, lineHeight: 24, textAlign: 'right', ...numbers },
  guidance: { fontSize: 13.5, lineHeight: 19 },
  marked: { backgroundColor: board.next, borderLeftWidth: 4, borderLeftColor: board.accent, paddingLeft: 8 },
  current: { backgroundColor: board.current },
  markedCurrent: { borderLeftWidth: 4, borderLeftColor: board.accent, paddingLeft: 8 },
  section: { gap: 7 },
  sectionTitle: { fontFamily: Fonts.semibold, fontSize: 16.5, lineHeight: 23, paddingHorizontal: 4 },
  sectionBody: { paddingHorizontal: 14, paddingVertical: 2, borderRadius: Radius.lg, borderWidth: 1 },
  other: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  otherName: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22 },
  otherTime: { fontFamily: Fonts.bold, width: 60, fontSize: 17, lineHeight: 23, textAlign: 'right', ...numbers },
  changeTimes: { fontFamily: Fonts.semibold, width: 130, fontSize: 15.5, lineHeight: 22, textAlign: 'right', ...numbers },
  event: { paddingVertical: 11 },
  eventLink: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.6 },
});
