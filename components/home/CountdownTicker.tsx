import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FIXED_AREA_MAX_SCALE, font, SHADOW_ROOM, skyShadow, tabular } from '@/components/home/homeText';
import { RollingText } from '@/components/home/RollingText';
import { useEverySecond } from '@/hooks/useEverySecond';
import { getCountdown } from '@/services/homePrayerView';

/** Widths of the letters, compared with their size. Every figure is equally wide, so nothing shifts. */
const FIGURE = 0.655;
const UNITS = { h: 0.61, m: 0.9, s: 0.55 } as const;
const IN = 1.02;
const SMALL = 0.72;
const GAP = 0.24;

type Props = {
  target: Date;
  size: number;
  /** The countdown never grows wider than this. */
  maxWidth: number;
  fontScale: number;
  /** False while the page is hidden. */
  running: boolean;
  still: boolean;
};

/** "In 9h 53m 12s". Only the figures that change roll; this is the only part that redraws each second. */
export const CountdownTicker = React.memo(function CountdownTicker({ target, size: wanted, maxWidth, fontScale, running, still }: Props) {
  const [now, setNow] = React.useState(() => Date.now());
  useEverySecond(running, setNow);
  // The next prayer replaces this one as the last second ends, so zero is never shown.
  const parts = getCountdown(target, Math.min(now, target.getTime() - 1));

  const width = IN * SMALL + parts.reduce((sum, part) => sum + GAP + part.value.length * FIGURE + UNITS[part.unit] * SMALL + 0.03, 0);
  const size = Math.min(wanted * Math.max(1, Math.min(fontScale, FIXED_AREA_MAX_SCALE)), maxWidth / width);
  const small = size * SMALL;
  const line = Math.round(size * 1.3);
  // Stands the smaller letters on the same line as the figures.
  const drop = { lineHeight: line, transform: [{ translateY: (size - small) * 0.364 }] };
  const box = (letters: number) => ({ width: letters + SHADOW_ROOM * 2, marginHorizontal: -SHADOW_ROOM });
  const plain = { allowFontScaling: false } as const;

  return (
    <View style={styles.row}>
      <Text {...plain} style={[styles.text, styles.unit, { fontSize: small }, drop, box(small * IN)]}>In</Text>
      {parts.map((part, index) => (
        // Counted from the right, so the seconds stay the seconds when the hours or minutes go.
        <View key={parts.length - index} style={[styles.row, { marginLeft: size * GAP }]}>
          {[...part.value].map((figure, place) => (
            <RollingText
              key={part.value.length - place}
              {...plain}
              boxStyle={{ width: size * FIGURE, height: line }}
              still={still}
              style={[styles.text, styles.figure, { fontSize: size, lineHeight: line }, box(size * FIGURE)]}
              travel={size * 0.5}
            >
              {figure}
            </RollingText>
          ))}
          <Text {...plain} style={[styles.text, styles.unit, { fontSize: small, marginLeft: size * 0.03 - SHADOW_ROOM, width: small * UNITS[part.unit] + SHADOW_ROOM * 2, marginRight: -SHADOW_ROOM }, drop]}>{part.unit}</Text>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  text: { ...skyShadow, color: '#ffffff', textAlign: 'center', includeFontPadding: false },
  figure: { ...font.bold, ...tabular },
  unit: { ...font.medium, color: '#fffffff0' },
});
