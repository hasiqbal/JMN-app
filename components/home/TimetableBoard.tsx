import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Hourglass from 'lucide-react-native/dist/esm/icons/hourglass';
import Sun from 'lucide-react-native/dist/esm/icons/sun';
import Sunrise from 'lucide-react-native/dist/esm/icons/sunrise';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { TABLE_MAX_SCALE, font, plain, tabular } from '@/components/home/homeText';
import type { HomePanel } from '@/hooks/useHomePrayer';
import { getNextRow, type HomeExtra, type HomeRow } from '@/services/homePrayerView';

type Table = { rows: HomeRow[]; extras: HomeExtra[] };
type Props = {
  design: 'ivory' | 'twoTone';
  width: number;
  /** The phone's text size setting. 1 is normal. */
  fontScale: number;
  today: Table | null;
  tomorrow: Table | null;
  panel: HomePanel | null;
  onOpenPrayer: (key: string) => void;
};

const { board, colours, spacing } = HOMEPAGE;
/** Room for each name in bold, so the label beside it always follows at the same distance. */
const NAME_WIDTHS: Record<string, number> = { Fajr: 42, Dhuhr: 56, Jummah: 78, Asr: 35, Maghrib: 75, Isha: 37 };
const LETTER_GAP = 0.8;
const EXTRA_ICONS: Record<string, typeof Sun> = { Ishraq: Sunrise, Duha: Sun, Zawaal: Hourglass };
const EMPTY: Table = {
  rows: ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((name) => ({
    key: name, label: name, begins: '--:--', jamaat: name === 'Sunrise' ? '' : '--:--', state: 'upcoming', quiet: name === 'Sunrise',
  })),
  extras: [],
};
const limit = { maxFontSizeMultiplier: TABLE_MAX_SCALE, numberOfLines: 1 } as const;

/** Every measurement that depends on the phone, in one place so that headings and times share the same edges. */
function getSizes(design: Props['design'], width: number, fontScale: number) {
  const scale = Math.max(1, Math.min(fontScale, TABLE_MAX_SCALE));
  const margin = design === 'ivory' ? (width < 380 ? 8 : 12) : 0;
  const edge = design === 'ivory' ? (width < 380 ? 12 : 15) : spacing.side;
  const column = (width < 380 ? 82 : width < 420 ? 90 : 98) * (1 + (scale - 1) * 0.8);
  const gap = design === 'twoTone' ? 8 : 0;
  return { scale, large: scale > 1.1, small: width < (design === 'ivory' ? 400 : 380), margin, edge, column, name: width - margin * 2 - edge - column * 2 - gap, gap };
}
type Sizes = ReturnType<typeof getSizes>;

function Badge({ kind, scale }: { kind: 'current' | 'next'; scale: number }) {
  const current = kind === 'current';
  return (
    <View style={[styles.badge, { width: (current ? 67 : 43) * scale, minHeight: 19 * scale, backgroundColor: current ? board.accent : colours.emerald }]}>
      <Text {...limit} style={[styles.badgeText, { color: current ? colours.goldText : '#ffffff' }]}>{current ? 'CURRENT' : 'NEXT'}</Text>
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
        <Text {...limit} style={[styles.tomorrow, tabular, nextIsTomorrow && styles.tomorrowNext, nextIsTomorrow && (large || width < 86) && { fontSize: 14 }]}>{`+24h ${tomorrow}`}</Text>
      ) : null}
    </View>
  );
}

type RowProps = {
  row: HomeRow; tomorrow?: HomeRow; status: 'current' | 'next' | null; nextIsTomorrow: boolean;
  line: boolean; twoTone: boolean; sizes: Sizes; onOpen: (key: string) => void;
};

function Row({ row, tomorrow, status, nextIsTomorrow, line, twoTone, sizes, onOpen }: RowProps) {
  const later = row.state === 'past' ? tomorrow : undefined;
  const sunrise = row.key === 'Sunrise';
  const onGreen = status === 'current' || (twoTone && status !== 'next');
  const nameColor = onGreen ? (sunrise ? '#ffffffcc' : '#ffffff') : sunrise ? board.softInk : board.ink;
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
        status === 'current' && styles.current,
        status === 'next' && styles.next,
        pressed && styles.pressed,
      ]}
    >
      {line ? (
        <View style={styles.lines}>
          <View style={[styles.line, { width: sizes.name }, twoTone ? styles.lineOnGreen : { marginLeft: sizes.edge, width: sizes.name - sizes.edge }]} />
          <View style={[styles.line, styles.lineRest, !twoTone && { marginRight: sizes.edge }]} />
        </View>
      ) : null}
      {status === 'current' ? <View style={styles.accent} /> : null}
      <View style={{ width: sizes.name, paddingLeft: sizes.edge, marginRight: sizes.gap }}>
        <View style={styles.nameLine}>
          <Text {...limit} style={[styles.name, { color: nameColor, minWidth: (NAME_WIDTHS[row.label] ?? 0) * sizes.scale }, sunrise && styles.nameQuiet]}>
            {row.label}
          </Text>
          {status ? <Badge kind={status} scale={sizes.scale} /> : null}
        </View>
        {sunrise ? (
          <Text {...limit} numberOfLines={2} style={[styles.note, { color: onGreen ? '#ffffffcc' : board.softInk }]}>Fajr ends at sunrise</Text>
        ) : null}
      </View>
      <Time {...time} today={row.begins} tomorrow={later?.begins} />
      <Time {...time} today={row.jamaat} tomorrow={later?.jamaat} />
    </Pressable>
  );
}

/** Ishraq, Duha and Zawal: three equal parts on the green, continuing the timetable. */
function Extras({ extras, tomorrow, twoTone, sizes }: { extras: HomeExtra[]; tomorrow?: HomeExtra[]; twoTone: boolean; sizes: Sizes }) {
  return (
    <View style={[styles.extras, twoTone ? styles.extrasJoined : { paddingHorizontal: sizes.margin, gap: sizes.large ? 6 : 8 }]}>
      {extras.map((extra, index) => {
        const Icon = EXTRA_ICONS[extra.key] ?? Sun;
        const later = extra.past ? tomorrow?.find((other) => other.key === extra.key) : undefined;
        return (
          <View
            key={extra.key}
            accessible
            accessibilityLabel={`${extra.label}${extra.current ? ', now' : ''}. ${extra.time}${later ? `. Tomorrow ${later.time}` : ''}`}
            style={[styles.extra, twoTone ? [index > 0 && styles.extraDivided] : styles.tile, !twoTone && extra.current && styles.tileCurrent, !twoTone && sizes.large && { paddingHorizontal: 8 }]}
          >
            <View style={styles.extraHead}>
              <Icon color={colours.gold} size={18} strokeWidth={1.8} />
              <Text {...limit} style={[styles.extraName, extra.current && styles.extraNow]}>{extra.label}</Text>
            </View>
            <Text {...limit} style={[styles.extraTime, tabular, extra.current && styles.extraNow]}>{extra.time}</Text>
            {later ? <Text {...limit} style={[styles.extraTomorrow, tabular]}>{`+24h ${later.time}`}</Text> : null}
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

/** The prayer timetable in the two designs under review. Which one shows is set in homepageConfig.ts. */
export const TimetableBoard = React.memo(function TimetableBoard({ design, width, fontScale, today, tomorrow, panel, onOpenPrayer }: Props) {
  const table = today ?? EMPTY;
  const twoTone = design === 'twoTone';
  const sizes = getSizes(design, width, fontScale);
  const next = today ? getNextRow(table.rows) : null;
  const statusOf = (row: HomeRow): RowProps['status'] => {
    if (row.key === 'Sunrise') return null; // Not a prayer. The header says "No prayer now".
    return row.state === 'current' ? 'current' : next?.key === row.key ? 'next' : null;
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { minHeight: board.heading * sizes.scale, marginHorizontal: sizes.margin, paddingRight: sizes.edge }]}>
        <Text {...limit} style={[styles.heading, styles.headingName, { width: sizes.name, paddingLeft: sizes.edge, marginRight: sizes.gap }]}>PRAYER</Text>
        <Text {...limit} style={[styles.heading, { width: sizes.column + LETTER_GAP }]}>BEGINS</Text>
        <Text {...limit} style={[styles.heading, { width: sizes.column + LETTER_GAP }]}>JAMAAT</Text>
      </View>

      <View style={[styles.body, !twoTone && { marginHorizontal: sizes.margin, borderRadius: 10 }]}>
        {twoTone ? <View style={[styles.nameSide, { width: sizes.name }]} /> : null}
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
              twoTone={twoTone}
            />
          );
        })}
      </View>

      {table.extras.length > 0 ? <Extras extras={table.extras} sizes={sizes} tomorrow={tomorrow?.extras} twoTone={twoTone} /> : null}
      {panel ? <Panel panel={panel} sizes={sizes} /> : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { backgroundColor: colours.emerald },
  header: { flexDirection: 'row', alignItems: 'center' },
  // The last letter's spacing is taken back, so the words end exactly above the times.
  heading: { ...plain.bold, color: board.headings, fontSize: 13, lineHeight: 18, letterSpacing: LETTER_GAP, marginRight: -LETTER_GAP, textAlign: 'right' },
  headingName: { textAlign: 'left' },
  body: { backgroundColor: board.ivory, overflow: 'hidden' },
  // The names stand on green, with a fine gold line where the two colours meet.
  nameSide: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: colours.emerald, borderRightWidth: 1.5, borderRightColor: '#c9a857' },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 4 },
  rowSingle: { alignItems: 'center' },
  current: { backgroundColor: board.current },
  next: { backgroundColor: board.next },
  pressed: { opacity: 0.72 },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: board.accent },
  lines: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row' },
  line: { height: 1, backgroundColor: board.line },
  lineOnGreen: { backgroundColor: '#ffffff24' },
  lineRest: { flex: 1 },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 },
  name: { ...plain.bold, fontSize: 19, lineHeight: 25 },
  nameQuiet: { ...plain.medium },
  note: { ...plain.medium, fontSize: 13, lineHeight: 18 },
  badge: { alignItems: 'stretch', justifyContent: 'center', borderRadius: 4 },
  badgeText: { ...plain.bold, fontSize: 11, lineHeight: 15, letterSpacing: 0.5, textAlign: 'center' },
  time: { ...plain.bold, fontSize: 20, lineHeight: 25, textAlign: 'right' },
  timeQuiet: { ...plain.medium },
  tomorrow: { ...plain.medium, color: board.tomorrow, fontSize: 14, lineHeight: 18, textAlign: 'right' },
  tomorrowNext: { ...plain.bold, color: board.ink, fontSize: 15 },
  extras: { flexDirection: 'row', paddingTop: 12, paddingBottom: 12 },
  extrasJoined: { paddingHorizontal: spacing.side, paddingTop: 14, paddingBottom: 14, backgroundColor: colours.giving },
  extra: { flex: 1 },
  extraDivided: { paddingLeft: 14, borderLeftWidth: 1, borderLeftColor: '#ffffff2b' },
  tile: { paddingHorizontal: 12, paddingVertical: 11, borderRadius: 8, backgroundColor: board.tile },
  tileCurrent: { backgroundColor: '#ffffff24' },
  extraHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  extraName: { ...plain.medium, flex: 1, color: '#ffffff', fontSize: 15.5, lineHeight: 21 },
  extraTime: { ...plain.bold, color: '#ffffff', fontSize: 21, lineHeight: 28, marginTop: 2 },
  extraNow: { color: colours.goldLight },
  extraTomorrow: { ...plain.medium, color: colours.tomorrow, fontSize: 14, lineHeight: 18 },
  panel: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 13,
    backgroundColor: colours.giving, borderTopWidth: 1, borderTopColor: '#e6c67f59',
  },
  panelMany: { flexDirection: 'column', alignItems: 'stretch', gap: 8 },
  panelWords: { flex: 1, paddingRight: 4 },
  panelTitle: { ...font.serif, color: colours.goldLight, fontSize: 18, lineHeight: 25, includeFontPadding: false },
  panelDay: { ...plain.medium, color: '#d6e2dc', fontSize: 14, lineHeight: 19 },
  panelTimes: { flexDirection: 'row', justifyContent: 'flex-end' },
  panelEven: { flex: 1 },
  panelLeft: { textAlign: 'left' },
  panelLabel: { ...plain.medium, color: board.headings, fontSize: 14, lineHeight: 19, textAlign: 'right' },
  panelTime: { ...plain.bold, color: '#ffffff', fontSize: 21, lineHeight: 26, textAlign: 'right' },
});
