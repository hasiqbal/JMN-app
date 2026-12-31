import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import Hourglass from 'lucide-react-native/dist/esm/icons/hourglass';
import Sun from 'lucide-react-native/dist/esm/icons/sun';
import Sunrise from 'lucide-react-native/dist/esm/icons/sunrise';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { TABLE_MAX_SCALE, font, tabular } from '@/components/home/homeText';
import type { HomePanel } from '@/hooks/useHomePrayer';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { getNextRow, type HomeExtra, type HomeRow } from '@/services/homePrayerView';

type Table = { rows: HomeRow[]; extras: HomeExtra[] };
type Props = {
  width: number;
  /** The phone's text size setting. 1 is normal. */
  fontScale: number;
  today: Table | null;
  tomorrow: Table | null;
  panel: HomePanel | null;
  /** The prayer whose sheet is open. */
  openKey: string | null;
  onOpenPrayer: (key: string) => void;
};

const { board, colours } = HOMEPAGE;
/** Room for each name in bold, so the label beside it always follows at the same distance. */
const NAME_WIDTHS: Record<string, number> = { Fajr: 37, Dhuhr: 58, Jummah: 80, Asr: 35, Maghrib: 77, Isha: 41 };
const EXTRA_ICONS: Record<string, typeof Sun> = { Ishraq: Sunrise, Duha: Sun, Zawaal: Hourglass };
const EMPTY: Table = {
  rows: ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((name) => ({
    key: name, label: name, begins: '--:--', jamaat: name === 'Sunrise' ? '' : '--:--', state: 'upcoming', quiet: name === 'Sunrise',
  })),
  extras: [['Ishraq', 'Ishraq'], ['Duha', 'Duha'], ['Zawaal', 'Zawal']].map(([key, label]) => ({ key, label, time: '--:--', current: false, past: false })),
};
const limit = { maxFontSizeMultiplier: TABLE_MAX_SCALE, numberOfLines: 1 } as const;

/** Every measurement that depends on the phone, in one place so that headings and times share the same edges. */
function getSizes(width: number, fontScale: number) {
  const scale = Math.max(1, Math.min(fontScale, TABLE_MAX_SCALE));
  const margin = width < 380 ? 8 : 12;
  const edge = width < 380 ? 12 : 15;
  const column = (width < 380 ? 82 : width < 420 ? 90 : 98) * scale;
  return { scale, large: scale > 1.1, small: width < 400, margin, edge, column, name: width - margin * 2 - edge - column * 2 };
}
type Sizes = ReturnType<typeof getSizes>;

function Badge({ kind, scale }: { kind: 'current' | 'next'; scale: number }) {
  const current = kind === 'current';
  return (
    <View style={[styles.badge, { width: (current ? 56 : 40) * scale, minHeight: 20 * scale, backgroundColor: current ? board.accent : colours.emerald }]}>
      <Text {...limit} style={[styles.badgeText, { color: current ? colours.goldText : '#ffffff' }]}>{current ? 'Current' : 'Next'}</Text>
    </View>
  );
}

function Time({ today, tomorrow, color, width, nextIsTomorrow, faded, large }: {
  today: string; tomorrow?: string; color: string; width: number; nextIsTomorrow: boolean; faded: boolean; large: boolean;
}) {
  return (
    <View style={{ width }}>
      <Text {...limit} style={[styles.time, tabular, { color }, faded && styles.timeQuiet]}>{today || '—'}</Text>
      {tomorrow ? (
        <Text {...limit} style={[styles.tomorrow, tabular, nextIsTomorrow && styles.tomorrowNext, width < 86 && { fontSize: 12.5 }, nextIsTomorrow && large && { fontSize: 13 }]}>{`+24h ${tomorrow}`}</Text>
      ) : null}
    </View>
  );
}

/** The colour behind the current and next prayer. It fades in, so a new prayer arrives gently. */
function Band({ current, reducedMotion }: { current: boolean; reducedMotion: boolean }) {
  const [shown] = React.useState(() => new Animated.Value(0));
  React.useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: reducedMotion ? 0 : 300, useNativeDriver: true }).start();
  }, [reducedMotion, shown]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.band, { backgroundColor: current ? board.current : board.next, opacity: shown }]}>
      {current ? <View style={styles.accent} /> : null}
    </Animated.View>
  );
}

type RowProps = {
  row: HomeRow; tomorrow?: HomeRow; status: 'current' | 'next' | null; nextIsTomorrow: boolean;
  line: boolean; open: boolean; reducedMotion: boolean; sizes: Sizes; onOpen: (key: string) => void;
};

function Row({ row, tomorrow, status, nextIsTomorrow, line, open, reducedMotion, sizes, onOpen }: RowProps) {
  const sunrise = row.key === 'Sunrise';
  // Sunrise is a moment, so it has gone as soon as it is reached.
  const later = row.state === 'past' || (sunrise && row.state === 'current') ? tomorrow : undefined;
  const nameColor = status === 'current' ? '#ffffff' : sunrise ? board.softInk : board.ink;
  const timeColor = status === 'current' ? '#ffffff' : sunrise || nextIsTomorrow ? board.softInk : board.ink;
  const time = { color: timeColor, width: sizes.column, nextIsTomorrow, faded: sunrise || nextIsTomorrow, large: sizes.large };

  return (
    <Pressable
      accessible
      accessibilityHint={sunrise ? undefined : 'Opens more about this prayer'}
      accessibilityLabel={[
        `${row.label}${status === 'current' ? ', current prayer' : status === 'next' ? `, next prayer${nextIsTomorrow ? ', tomorrow' : ''}` : ''}`,
        `begins ${row.begins}`,
        row.secondJamaat ? `Jamaats ${row.jamaat} and ${row.secondJamaat}` : row.jamaat ? `Jamaat ${row.jamaat}` : 'Fajr ends at sunrise',
        later ? `Tomorrow begins ${later.begins}${later.jamaat ? `, Jamaat ${later.jamaat}` : ''}` : '',
      ].filter(Boolean).join('. ')}
      accessibilityRole={sunrise ? undefined : 'button'}
      disabled={sunrise}
      onPress={() => onOpen(row.key)}
      style={({ pressed }) => [
        styles.row,
        { minHeight: board.row * sizes.scale, paddingRight: sizes.edge },
        !later && !sunrise && styles.rowSingle,
        pressed && (status === 'current' ? styles.pressedGreen : styles.pressed),
      ]}
    >
      {line ? <View style={[styles.line, { left: sizes.edge, right: sizes.edge }]} /> : null}
      {status ? <Band key={status} current={status === 'current'} reducedMotion={reducedMotion} /> : null}
      {open ? <View style={styles.open} /> : null}
      <View style={{ width: sizes.name, paddingLeft: sizes.edge }}>
        <View style={styles.nameLine}>
          <Text {...limit} style={[styles.name, { color: nameColor, minWidth: (NAME_WIDTHS[row.label] ?? 0) * sizes.scale }, sunrise && styles.nameQuiet]}>
            {row.label}
          </Text>
          {status ? <Badge kind={status} scale={sizes.scale} /> : null}
        </View>
        {sunrise ? (
          <Text {...limit} numberOfLines={2} style={[styles.note, { color: board.softInk }]}>Fajr ends at sunrise</Text>
        ) : null}
      </View>
      <Time {...time} today={row.begins} tomorrow={later?.begins} />
      <Time {...time} today={row.jamaat} tomorrow={later?.jamaat} />
    </Pressable>
  );
}

/** Ishraq, Duha and Zawal: three equal parts on the green, continuing the timetable. */
function Extras({ extras, tomorrow, sizes }: { extras: HomeExtra[]; tomorrow?: HomeExtra[]; sizes: Sizes }) {
  return (
    <View style={[styles.extras, { paddingHorizontal: sizes.margin, gap: sizes.large ? 6 : 8 }]}>
      {extras.map((extra) => {
        const Icon = EXTRA_ICONS[extra.key] ?? Sun;
        const later = extra.past ? tomorrow?.find((other) => other.key === extra.key) : undefined;
        return (
          <View
            key={extra.key}
            accessible
            accessibilityLabel={`${extra.label}${extra.current ? ', now' : ''}. ${extra.time}${later ? `. Tomorrow ${later.time}` : ''}`}
            style={[styles.tile, extra.current && styles.tileCurrent, sizes.large && { paddingHorizontal: 8 }]}
          >
            <View style={styles.extraHead}>
              <Icon color={colours.gold} size={18} strokeWidth={1.8} />
              <Text {...limit} style={[styles.extraName, extra.current && styles.extraNow]}>{extra.label}</Text>
            </View>
            <Text {...limit} style={[styles.extraTime, tabular, extra.current && styles.extraNow]}>{extra.time}</Text>
            {later ? <Text {...limit} style={[styles.extraTomorrow, tabular, sizes.column < 86 && { fontSize: 12.5 }]}>{`+24h ${later.time}`}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Jummah (or Eid). The times stand under Begins and Jamaat, so the eye keeps the same two columns. */
function Panel({ panel, sizes }: { panel: HomePanel; sizes: Sizes }) {
  // More than two jamaats, or very large text, need the words above the times.
  const many = panel.times.length > 2 || sizes.large;
  const spread = panel.times.length > 2; // Eid: one even row
  return (
    <View
      accessible
      accessibilityLabel={`${panel.title}, ${panel.day}. ${panel.times.map((entry) => `${entry.label}, ${entry.time}`).join('. ')}`}
      style={[styles.panel, { paddingHorizontal: sizes.margin + sizes.edge }, many && styles.panelMany]}
    >
      <View style={!many && styles.panelWords}>
        <Text {...limit} adjustsFontSizeToFit style={[styles.panelTitle, sizes.small && !many && { fontSize: 16 }]}>{panel.title}</Text>
        <Text {...limit} adjustsFontSizeToFit style={styles.panelDay}>{panel.day}</Text>
      </View>
      <View style={styles.panelTimes}>
        {panel.times.map((entry) => (
          <View key={`${entry.label}${entry.time}`} style={spread ? styles.panelEven : { width: sizes.column }}>
            <Text {...limit} style={[styles.panelLabel, spread && styles.panelLeft]}>{entry.label}</Text>
            <Text {...limit} style={[styles.panelTime, tabular, spread && styles.panelLeft]}>{entry.time}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The prayer timetable: ivory on emerald, with tomorrow's times under each time that has gone. */
export const TimetableBoard = React.memo(function TimetableBoard({ width, fontScale, today, tomorrow, panel, openKey, onOpenPrayer }: Props) {
  const table = today ?? EMPTY;
  const reducedMotion = useReducedMotion();
  const sizes = getSizes(width, fontScale);
  const next = today ? getNextRow(table.rows) : null;
  const statusOf = (row: HomeRow): RowProps['status'] => {
    if (row.key === 'Sunrise') return null; // Not a prayer. The header says "No prayer now".
    return row.state === 'current' ? 'current' : next?.key === row.key ? 'next' : null;
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { minHeight: board.heading * sizes.scale, marginHorizontal: sizes.margin, paddingRight: sizes.edge }]}>
        <Text {...limit} style={[styles.heading, styles.headingName, { width: sizes.name, paddingLeft: sizes.edge }]}>Prayer</Text>
        <Text {...limit} style={[styles.heading, { width: sizes.column }]}>Begins</Text>
        <Text {...limit} style={[styles.heading, { width: sizes.column }]}>Jamaat</Text>
      </View>

      <View style={[styles.body, { marginHorizontal: sizes.margin }]}>
        {table.rows.map((row, index) => {
          const status = statusOf(row);
          return (
            <Row
              key={row.key}
              line={index > 0 && !status && !statusOf(table.rows[index - 1])}
              nextIsTomorrow={status === 'next' && !!next?.tomorrow}
              onOpen={onOpenPrayer}
              row={row}
              sizes={sizes}
              status={status}
              tomorrow={tomorrow?.rows.find((other) => other.key === row.key)}
              open={openKey === row.key}
              reducedMotion={reducedMotion}
            />
          );
        })}
      </View>

      {table.extras.length > 0 ? <Extras extras={table.extras} sizes={sizes} tomorrow={tomorrow?.extras} /> : null}
      {panel ? <Panel panel={panel} sizes={sizes} /> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { backgroundColor: colours.emerald },
  header: { flexDirection: 'row', alignItems: 'center' },
  heading: { ...font.bold, color: board.headings, fontSize: 13, lineHeight: 18, textAlign: 'right' },
  headingName: { textAlign: 'left' },
  body: { backgroundColor: board.ivory, borderRadius: 10, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  rowSingle: { alignItems: 'center' },
  band: { pointerEvents: 'none' },
  open: { ...StyleSheet.absoluteFillObject, borderWidth: 2, borderColor: board.accent, pointerEvents: 'none' },
  pressed: { backgroundColor: '#e9e3cf' },
  pressedGreen: { opacity: 0.85 },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: board.accent },
  line: { position: 'absolute', top: 0, height: 1, backgroundColor: board.line },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 7 },
  name: { ...font.bold, fontSize: 18, lineHeight: 25 },
  nameQuiet: { ...font.medium },
  note: { ...font.regular, fontSize: 13, lineHeight: 18 },
  badge: { alignItems: 'stretch', justifyContent: 'center', borderRadius: 4 },
  badgeText: { ...font.bold, fontSize: 11.5, lineHeight: 15, textAlign: 'center' },
  time: { ...font.strong, fontSize: 19, lineHeight: 25, textAlign: 'right' },
  timeQuiet: { ...font.medium },
  tomorrow: { ...font.medium, color: board.tomorrow, fontSize: 13.5, lineHeight: 18, textAlign: 'right' },
  tomorrowNext: { ...font.strong, color: board.ink, fontSize: 14 },
  extras: { flexDirection: 'row', paddingTop: 12, paddingBottom: 12 },
  tile: { flex: 1, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 8, backgroundColor: board.tile },
  tileCurrent: { backgroundColor: '#ffffff24' },
  extraHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  extraName: { ...font.medium, flex: 1, color: '#ffffff', fontSize: 14.5, lineHeight: 21 },
  extraTime: { ...font.strong, color: '#ffffff', fontSize: 18, lineHeight: 25, marginTop: 2 },
  extraNow: { color: colours.goldLight },
  extraTomorrow: { ...font.medium, color: colours.tomorrow, fontSize: 13, lineHeight: 18 },
  panel: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 13,
    backgroundColor: colours.giving, borderTopWidth: 1, borderTopColor: '#e6c67f59',
  },
  panelMany: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  panelWords: { flex: 1, paddingRight: 4 },
  panelTitle: { ...font.serif, color: colours.goldLight, fontSize: 19, lineHeight: 25, includeFontPadding: false },
  panelDay: { ...font.regular, color: '#d6e2dc', fontSize: 13.5, lineHeight: 19 },
  panelTimes: { flexDirection: 'row', justifyContent: 'flex-end' },
  panelEven: { flex: 1 },
  panelLeft: { textAlign: 'left' },
  panelLabel: { ...font.medium, color: board.headings, fontSize: 13.5, lineHeight: 19, textAlign: 'right' },
  panelTime: { ...font.strong, color: '#ffffff', fontSize: 19, lineHeight: 26, textAlign: 'right' },
});
