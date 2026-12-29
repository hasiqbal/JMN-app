import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import type { HomeLayout } from '@/components/home/homeLayout';
import { FIXED_AREA_MAX_SCALE, font, tabular } from '@/components/home/homeText';
import type { HomeNotice } from '@/hooks/useHomePrayer';
import type { HomeExtra, HomeRow } from '@/services/homePrayerView';

type Table = { rows: HomeRow[]; extras: HomeExtra[] };
type Props = { today: Table | null; tomorrow: Table | null; notice: HomeNotice | null; layout: HomeLayout };

export const NOTICE_HEIGHT = 27;
export const SECOND_JAMAAT_HEIGHT = 16;
/** Room for tomorrow's times under Ishraq, Duha and Zawal. */
export const EXTRAS_TOMORROW_HEIGHT = 10;

/** True once an extra time has passed, so tomorrow's is shown under it. */
export const hasPastExtra = (extras: readonly HomeExtra[] | undefined) => !!extras?.some((extra) => extra.past);

const { emerald, goldLight } = HOMEPAGE.colours;
const EMPTY: Table = {
  rows: ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((name) => ({
    key: name, label: name, begins: '--:--', jamaat: name === 'Sunrise' ? '' : '--:--', state: 'upcoming', quiet: true,
  })),
  extras: [],
};
const limit = { maxFontSizeMultiplier: FIXED_AREA_MAX_SCALE, numberOfLines: 1 } as const;

/** Tomorrow's time in small gold text, under a time that has passed. */
function TomorrowTime({ time }: { time: string }) {
  return <Text {...limit} style={[styles.tomorrow, tabular]}>+24h {time}</Text>;
}

function Row({ row, tomorrow, layout }: { row: HomeRow; tomorrow?: HomeRow; layout: HomeLayout }) {
  const current = row.state === 'current';
  const color = current ? emerald : row.state === 'past' || row.quiet ? '#ffffffc7' : '#ffffff';
  const strong = current || (row.state === 'upcoming' && !row.quiet);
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
        current && styles.current,
      ]}
    >
      <Text {...limit} style={[styles.name, { color }, current && font.bold]}>{row.label}</Text>
      <View style={styles.column}>
        <Text {...limit} style={time}>{row.begins}</Text>
        {next ? <TomorrowTime time={next.begins} /> : null}
      </View>
      <View style={styles.column}>
        <Text {...limit} style={[time, strong && font.bold]}>{row.jamaat}</Text>
        {row.secondJamaat ? <Text {...limit} style={[time, styles.second, strong && font.bold]}>{row.secondJamaat}</Text> : null}
        {next?.jamaat ? <TomorrowTime time={next.jamaat} /> : null}
      </View>
    </View>
  );
}

export const PrayerTable = React.memo(function PrayerTable({ today, tomorrow, notice, layout }: Props) {
  const [day, setDay] = React.useState<'today' | 'tomorrow'>('today');
  const table = (day === 'today' ? today : tomorrow) ?? EMPTY;

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { height: layout.tableHeader }]}>
        <View accessibilityRole="tablist" style={styles.tabs}>
          {(['today', 'tomorrow'] as const).map((name) => {
            const selected = day === name;
            return (
              <Pressable
                key={name}
                accessibilityLabel={name === 'today' ? "Today's times" : "Tomorrow's times"}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                hitSlop={{ top: 5, bottom: 5, left: 9, right: 9 }}
                onPress={() => setDay(name)}
                style={({ pressed }) => [styles.tab, selected && styles.tabSelected, pressed && styles.pressed]}
              >
                <Text {...limit} style={[styles.tabText, selected && styles.tabTextSelected]}>
                  {name === 'today' ? 'Today' : 'Tomorrow'}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text {...limit} style={styles.heading}>Begins</Text>
        <Text {...limit} style={styles.heading}>Jamaat</Text>
      </View>

      {table.rows.map((row) => (
        <Row
          key={row.key}
          layout={layout}
          row={row}
          tomorrow={day === 'today' ? tomorrow?.rows.find((other) => other.key === row.key) : undefined}
        />
      ))}

      {table.extras.length > 0 ? (
        <View style={[styles.extras, { paddingVertical: layout.extrasPadding }]}>
          {table.extras.map((extra) => {
            const next = extra.past ? tomorrow?.extras.find((other) => other.key === extra.key) : undefined;
            return (
              <View
                key={extra.key}
                accessible
                accessibilityLabel={`${extra.label}${extra.current ? ', now' : ''}. ${extra.time}${next ? `. Tomorrow ${next.time}` : ''}`}
              >
                <View style={[styles.extra, extra.current && styles.extraCurrent]}>
                  <Text {...limit} style={[styles.extraName, extra.current && { color: emerald }]}>{extra.label}</Text>
                  <Text {...limit} style={[styles.extraTime, tabular, extra.current && { color: emerald }]}>{extra.time}</Text>
                </View>
                {next ? <View style={styles.extraTomorrow}><TomorrowTime time={next.time} /></View> : null}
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

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: HOMEPAGE.spacing.side },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 3 },
  tabs: { flex: 1, flexDirection: 'row', gap: 18, height: '100%' },
  tab: { height: '100%', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabSelected: { borderBottomColor: '#ffffff' },
  tabText: { ...font.regular, color: '#ffffffe0', fontSize: 17, includeFontPadding: false },
  tabTextSelected: { ...font.bold, color: '#ffffff' },
  pressed: { opacity: 0.6 },
  heading: { ...font.regular, width: 78, textAlign: 'right', color: '#ffffffe0', fontSize: 14.5 },
  row: { flexDirection: 'row', alignItems: 'center' },
  current: { backgroundColor: '#ffffff', borderRadius: 8, marginHorizontal: -10, paddingHorizontal: 10 },
  name: { ...font.regular, flex: 1, fontSize: HOMEPAGE.text.row, includeFontPadding: false },
  time: { ...font.regular, width: 78, textAlign: 'right', fontSize: HOMEPAGE.text.row, includeFontPadding: false },
  timeAbove: { lineHeight: 18 },
  column: { width: 78 },
  tomorrow: { ...font.semi, color: goldLight, fontSize: 12.5, lineHeight: 12.5, textAlign: 'right', includeFontPadding: false },
  second: { fontSize: 16, lineHeight: 18 },
  extras: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 1, borderTopWidth: 1, borderTopColor: '#ffffff2e' },
  extra: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  extraTomorrow: { marginTop: -3 },
  extraCurrent: { backgroundColor: '#ffffff', borderRadius: 6, paddingHorizontal: 8, marginHorizontal: -8 },
  extraName: { ...font.regular, color: '#ffffffc9', fontSize: 15, lineHeight: 21 },
  extraTime: { ...font.bold, color: '#ffffff', fontSize: 15, lineHeight: 21 },
  notice: { height: NOTICE_HEIGHT, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  noticeLabel: { ...font.bold, color: goldLight, fontSize: 15.5, lineHeight: 21 },
  noticeTimes: { ...font.bold, color: goldLight, fontSize: 15.5, lineHeight: 21, flexShrink: 1, textAlign: 'right' },
});
