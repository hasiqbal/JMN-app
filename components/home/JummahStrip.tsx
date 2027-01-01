import React from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { TABLE_MAX_SCALE, font, tabular } from '@/components/home/homeText';
import type { HomeOccasion } from '@/hooks/useHomePrayer';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const { board, colours, spacing } = HOMEPAGE;
const panels = HOMEPAGE.topDesign === 'panels';
const HEIGHT = panels ? 54 : 50;
const limit = { maxFontSizeMultiplier: TABLE_MAX_SCALE, numberOfLines: 1 } as const;

/** A dome between two minarets, in the same line weight as the app's other icons. */
function MasjidIcon({ color, size }: { color: string; size: number }) {
  return (
    <Svg fill="none" height={size} stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} viewBox="0 0 24 24" width={size}>
      <Path d="M2 21h20M3.5 21V8.5L4.75 6 6 8.5V21M18 21V8.5L19.25 6l1.25 2.5V21M6 13h12M7.5 13c-.6-3.6 3-4.6 4.5-7.5 1.5 2.9 5.1 3.9 4.5 7.5M12 5.5V3M9.8 21v-3.200c0-1.300 1-2.100 2.200-2.800 1.200.7 2.200 1.500 2.200 2.800V21" />
    </Svg>
  );
}

function Strip({ occasion, scale, wrap }: { occasion: HomeOccasion; scale: number; wrap: boolean }) {
  const { name, when, day, times } = occasion;
  const narrow = useWindowDimensions().width < 350;
  const anyPast = times.some((entry) => entry.state === 'past');
  const timeWidth = { minWidth: (narrow ? 49 : 52) * scale };
  return (
    <View
      accessible
      accessibilityLabel={`${name} ${when}, ${day}. ${times.map((entry) => `${times.length > 1 ? `${entry.label} jamaat` : 'Jamaat'} ${entry.time}${entry.state === 'past' ? ', has started' : ''}`).join('. ')}`}
      style={[styles.strip, panels ? styles.ivory : styles.green, wrap && styles.wrapped]}
    >
      <View style={[styles.head, wrap && styles.headWrapped, narrow && styles.headNarrow]}>
        <MasjidIcon color={panels ? colours.goldDeep : colours.gold} size={panels ? 28 : 23} />
        <View style={[styles.words, wrap && styles.wordsWrapped]}>
          <Text {...limit} adjustsFontSizeToFit style={[styles.name, { color: panels ? colours.emerald : '#ffffff' }]}>{name}</Text>
          <Text {...limit} adjustsFontSizeToFit style={[styles.when, !panels && styles.whenGreen]}>{when === 'today' ? 'Today' : 'Tomorrow'}</Text>
        </View>
      </View>
      <View style={[styles.times, panels && !wrap && styles.timesPanel, wrap && styles.timesWrapped]}>
        {times.map((entry, index) => {
          const past = entry.state === 'past';
          const lit = anyPast && entry.state === 'next';
          return panels && !wrap ? (
            <View key={entry.time} style={[styles.cell, index > 0 && styles.cellLine, index === times.length - 1 && styles.cellLast, lit && styles.cellLit]}>
              <Text {...limit} style={[styles.ordinal, styles.ordinalAbove, past && styles.pastInk]}>{times.length > 1 ? entry.label : 'Jamaat'}</Text>
              <Text {...limit} style={[styles.time, styles.timeBig, tabular, past && styles.pastInk]}>{entry.time}</Text>
            </View>
          ) : (
            <React.Fragment key={entry.time}>
              {index > 0 ? <View style={[styles.rule, panels && styles.ruleInk, narrow && styles.ruleNarrow]} /> : null}
              <View style={styles.pair}>
                {times.length > 1 ? <Text {...limit} style={[styles.ordinal, panels && styles.ordinalInk, past && styles.past, lit && styles.lit]}>{entry.label}</Text> : null}
                <Text {...limit} style={[styles.time, timeWidth, tabular, panels && styles.timeInk, past && styles.past, past && styles.pastTime, lit && styles.lit, narrow && styles.timeNarrow]}>{entry.time}</Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Jummah (or Eid) directly under the masjid. It is there from the first frame on the days that need it,
 * and only slides open or shut if that changes while the page is being looked at.
 */
export const JummahStrip = React.memo(function JummahStrip({ occasion, fontScale }: { occasion: HomeOccasion | null; fontScale: number }) {
  const still = useReducedMotion();
  const scale = Math.max(1, Math.min(fontScale, TABLE_MAX_SCALE));
  // Keeps the last one on screen while it slides shut.
  const [last, setLast] = React.useState(occasion);
  if (occasion && occasion !== last) setLast(occasion);
  const wrap = (last?.times.length ?? 0) > 2 || scale > 1.1;
  const full = (wrap ? HEIGHT + 22 : HEIGHT) * scale;

  const [open] = React.useState(() => new Animated.Value(occasion ? 1 : 0));
  const visible = !!occasion;
  const [gone, setGone] = React.useState(!visible);
  if (visible && gone) setGone(false);
  React.useEffect(() => {
    const animation = Animated.timing(open, { toValue: visible ? 1 : 0, duration: still ? 0 : 280, easing: Easing.inOut(Easing.quad), useNativeDriver: false });
    animation.start(({ finished }) => { if (finished && !visible) setGone(true); });
    return () => animation.stop();
  }, [open, still, visible]);

  if (gone || !last) return null;
  return (
    <Animated.View style={{ height: open.interpolate({ inputRange: [0, 1], outputRange: [0, full] }), overflow: 'hidden' }}>
      <View style={{ height: full }}><Strip occasion={last} scale={scale} wrap={wrap} /></View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  strip: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.side },
  wrapped: { flexDirection: 'column', alignItems: 'stretch', justifyContent: 'center', gap: 2 },
  head: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  headWrapped: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  headNarrow: { gap: 7 },
  words: { flex: 1 },
  wordsWrapped: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  name: { ...font.serif, fontSize: panels ? 19 : 18, lineHeight: panels ? 24 : 22, includeFontPadding: false },
  when: { ...font.medium, color: board.softInk, fontSize: 13, lineHeight: 17, includeFontPadding: false },
  whenGreen: { color: '#c9d8d0', lineHeight: 16 },
  times: { flexDirection: 'row', alignItems: 'center' },
  // Large text, or three jamaats: the times go on a line of their own, under the name.
  timesWrapped: { paddingLeft: panels ? 34 : 29 },
  timesPanel: { alignSelf: 'stretch' },

  // Option A: one line on the shared green.
  green: { marginHorizontal: spacing.side, paddingHorizontal: 0, borderBottomWidth: 1, borderBottomColor: '#e6c67f40' },
  pair: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  rule: { width: 1, height: 22, marginLeft: 10, marginRight: 7, backgroundColor: '#e6c67f59' },
  ruleNarrow: { marginLeft: 7, marginRight: 4 },
  timeNarrow: { fontSize: 17 },
  ruleInk: { backgroundColor: '#a57c2840' },
  ordinalInk: { color: '#7c5c16' },
  timeInk: { color: board.ink },
  ordinal: { ...font.medium, color: board.headings, fontSize: 13, lineHeight: 18, includeFontPadding: false, minWidth: 24, textAlign: 'right' },
  time: { ...font.strong, color: '#ffffff', fontSize: 18, lineHeight: 24, includeFontPadding: false, textAlign: 'right' },
  past: { color: panels ? '#6b7a71' : '#a9bdb4' },
  pastTime: { ...font.medium },
  lit: { color: panels ? board.ink : colours.goldLight },

  // Option B: its own ivory band, with each jamaat in a cell.
  ivory: { backgroundColor: board.ivory, paddingRight: 0 },
  cell: { width: 84, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  cellLast: { width: 74 + spacing.side, paddingLeft: 10, paddingRight: spacing.side },
  cellLine: { borderLeftWidth: 1, borderLeftColor: '#a57c2840' },
  cellLit: { backgroundColor: board.next },
  ordinalAbove: { color: '#7c5c16', alignSelf: 'stretch', textAlign: 'center' },
  timeBig: { color: board.ink, fontSize: 20, lineHeight: 25, alignSelf: 'stretch', textAlign: 'center' },
  pastInk: { color: '#6b7a71', ...font.medium },
});
