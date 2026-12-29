import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import type { HomeLayout } from '@/components/home/homeLayout';
import { FIXED_AREA_MAX_SCALE, font, tabular } from '@/components/home/homeText';
import type { HomeNotice } from '@/hooks/useHomePrayer';
import type { HomeExtra, HomeRow } from '@/services/homePrayerView';

type Table = { rows: HomeRow[]; extras: HomeExtra[] };
type Props = { today: Table | null; tomorrow: Table | null; notice: HomeNotice | null; layout: HomeLayout };

export const NOTICE_HEIGHT = 27;
export const SECOND_JAMAAT_HEIGHT = 18;
/** Room for tomorrow's times under Ishraq, Duha and Zawal. */
export const EXTRAS_TOMORROW_HEIGHT = 16;

/** True once an extra time has passed, so tomorrow's is shown under it. */
export const hasPastExtra = (extras: readonly HomeExtra[] | undefined) => !!extras?.some((extra) => extra.past);

const { champagne, emerald, goldLight, ivory } = HOMEPAGE.colours;
const EMPTY: Table = {
  rows: ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((name) => ({
    key: name, label: name, begins: '--:--', jamaat: name === 'Sunrise' ? '' : '--:--', state: 'upcoming', quiet: true,
  })),
  extras: [],
};
const limit = { maxFontSizeMultiplier: FIXED_AREA_MAX_SCALE, numberOfLines: 1 } as const;

/** Tomorrow's line: "+24h" once under the name, then each time directly under today's. */
function Tomorrow({ children, name }: { children: string; name?: boolean }) {
  return <Text {...limit} style={[styles.tomorrow, tabular, name && styles.tomorrowName]}>{children}</Text>;
}

function Row({ row, tomorrow, line, layout }: { row: HomeRow; tomorrow?: HomeRow; line: boolean; layout: HomeLayout }) {
  const current = row.state === 'current';
  const color = current ? emerald : row.state === 'past' || row.quiet ? '#ffffffbf' : '#ffffff';
  const next = row.state === 'past' ? tomorrow : undefined;
  const time = [styles.time, tabular, { color }, next && styles.timeAbove];
  const jamaat = row.secondJamaat ? `Jamaats ${row.jamaat} and ${row.secondJamaat}` : row.jamaat ? `Jamaat ${row.jamaat}` : '';

  return (
    <View
      accessible
      accessibilityLabel={[`${row.label}${current ? ', now' : ''}`, `begins ${row.begins}`, jamaat,
        next ? `Tomorrow begins ${next.begins}${next.jamaat ? `, Jamaat ${next.jamaat}` : ''}` : ''].filter(Boolean).join('. ')}
      style={[
        styles.row,
        { minHeight: (current ? layout.currentRow : layout.row) + (row.secondJamaat ? SECOND_JAMAAT_HEIGHT : 0) },
        // With two jamaats, everything lines up with the first one.
        !!row.secondJamaat && { alignItems: 'flex-start', paddingTop: next ? 1 : 7 },
        current && styles.current,
      ]}
    >
      {line ? <View style={styles.line} /> : null}
      <View style={styles.nameColumn}>
        <Text {...limit} style={[styles.name, { color }, current && font.serifBold, next && styles.timeAbove]}>{row.label}</Text>
        {next ? <Tomorrow name>+24h</Tomorrow> : null}
      </View>
      <View style={styles.column}>
        <Text {...limit} style={time}>{row.begins}</Text>
        {next ? <Tomorrow>{next.begins}</Tomorrow> : null}
      </View>
      <View style={styles.column}>
        <Text {...limit} style={[time, current && font.bold]}>{row.jamaat}</Text>
        {row.secondJamaat ? <Text {...limit} style={[time, styles.second, current && font.bold]}>{row.secondJamaat}</Text> : null}
        {next?.jamaat ? <Tomorrow>{next.jamaat}</Tomorrow> : null}
      </View>
    </View>
  );
}

export const PrayerTable = React.memo(function PrayerTable({ today, tomorrow, notice, layout }: Props) {
  const table = today ?? EMPTY;

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { height: layout.tableHeader }]}>
        <Text {...limit} style={[styles.heading, styles.prayerHeading]}>Prayer</Text>
        <Text {...limit} style={styles.heading}>Begins</Text>
        <Text {...limit} style={styles.heading}>Jamaat</Text>
      </View>

      {table.rows.map((row, index) => (
        <Row
          key={row.key}
          layout={layout}
          line={index > 0 && row.state !== 'current' && table.rows[index - 1].state !== 'current'}
          row={row}
          tomorrow={tomorrow?.rows.find((other) => other.key === row.key)}
        />
      ))}

      {table.extras.length > 0 ? (
        <View style={[styles.extras, table.rows[table.rows.length - 1].state === 'current' && styles.noLine]}>
          {table.extras.map((extra) => {
            const next = extra.past ? tomorrow?.extras.find((other) => other.key === extra.key) : undefined;
            return (
              <View
                key={extra.key}
                accessible
                accessibilityLabel={`${extra.label}${extra.current ? ', now' : ''}. ${extra.time}${next ? `. Tomorrow ${next.time}` : ''}`}
              >
                <View style={styles.extra}>
                  <Text {...limit} style={[styles.extraName, extra.current && styles.extraCurrent]}>{extra.label}</Text>
                  <Text {...limit} style={[styles.extraTime, tabular, extra.current && styles.extraCurrent]}>{extra.time}</Text>
                </View>
                {next ? (
                  <View style={styles.extra}>
                    <Tomorrow name>+24h</Tomorrow>
                    <Tomorrow>{next.time}</Tomorrow>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {notice ? (
        <View accessible style={styles.notice}>
          <Text {...limit} style={styles.noticeLabel}>{notice.label}</Text>
          <Text {...limit} adjustsFontSizeToFit style={[styles.noticeTimes, tabular]}>{notice.times}</Text>
        </View>
      ) : null}
    </View>
  );
});

const { side } = HOMEPAGE.spacing;
const styles = StyleSheet.create({
  wrap: { paddingHorizontal: side, backgroundColor: emerald },
  header: { flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 5 },
  heading: { ...font.regular, width: 78, textAlign: 'right', color: champagne, fontSize: 12.5, lineHeight: 18, letterSpacing: 1.1, textTransform: 'uppercase', includeFontPadding: false },
  prayerHeading: { flex: 1, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'center' },
  // Runs the full width of the screen, like a marked line on a printed timetable.
  current: { backgroundColor: ivory, marginHorizontal: -side, paddingHorizontal: side },
  nameColumn: { flex: 1 },
  name: { ...font.serif, fontSize: HOMEPAGE.text.prayerName, includeFontPadding: false },
  time: { ...font.regular, width: 78, textAlign: 'right', fontSize: HOMEPAGE.text.row, includeFontPadding: false },
  // Tall enough for the tails of g and j, then pulled up so the two lines sit together.
  timeAbove: { lineHeight: 25, marginBottom: -4 },
  line: { position: 'absolute', top: 0, left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: '#ffffff26' },
  column: { width: 78 },
  tomorrow: { ...font.regular, color: champagne, fontSize: HOMEPAGE.text.tomorrow, lineHeight: 15, textAlign: 'right', includeFontPadding: false },
  tomorrowName: { textAlign: 'left' },
  second: { lineHeight: 23, marginBottom: -4 },
  extras: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 9, paddingBottom: 9, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#ffffff30' },
  noLine: { borderTopColor: 'transparent' },
  extra: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  extraName: { ...font.serif, color: '#ffffffd0', fontSize: 15, lineHeight: 21, includeFontPadding: false },
  extraTime: { ...font.regular, color: '#ffffff', fontSize: 16, lineHeight: 21, includeFontPadding: false },
  extraCurrent: { ...font.bold, color: goldLight },
  notice: { height: NOTICE_HEIGHT, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  noticeLabel: { ...font.bold, color: goldLight, fontSize: 16, lineHeight: 21 },
  noticeTimes: { ...font.bold, color: goldLight, fontSize: 16, lineHeight: 21, flexShrink: 1, textAlign: 'right' },
});
