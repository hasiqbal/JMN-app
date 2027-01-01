import React from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, tabular } from '@/components/home/homeText';
import type { HomeOccasion } from '@/hooks/useHomePrayer';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const { board, spacing } = HOMEPAGE;
const panels = HOMEPAGE.topDesign === 'panels';
const HEIGHT = panels ? 38 : 42;
const MAX_SCALE = 1.15;

function Strip({ occasion, maxScale, scale, wrap }: { occasion: HomeOccasion; maxScale: number; scale: number; wrap: boolean }) {
  const { name, when, day, times } = occasion;
  const limit = { maxFontSizeMultiplier: maxScale, numberOfLines: 1 } as const;
  return (
    <View
      accessible
      accessibilityLabel={`${name} ${when}, ${day}. ${times.map((entry) => `${times.length > 1 ? `${entry.label} jamaat` : 'Jamaat'} ${entry.time}${entry.state === 'past' ? ', has started' : ''}`).join('. ')}`}
      style={[styles.strip, panels ? styles.ivory : styles.green, wrap && styles.wrapped]}
    >
      <Text {...limit} adjustsFontSizeToFit style={[styles.name, !wrap && styles.nameInLine]}>{`${name} ${when}`}</Text>
      <View style={styles.times}>
        {times.map((entry, index) => (
          <React.Fragment key={entry.time}>
            {index > 0 ? (
              <Text {...limit} style={[styles.and, { minWidth: 38 * scale }]}>{index === times.length - 1 ? 'and' : ','}</Text>
            ) : null}
            {/* Android can measure this font too narrow, so each time has a set width. */}
            <Text {...limit} style={[styles.time, tabular, { minWidth: 48 * scale }, entry.state === 'past' && styles.past]}>{entry.time}</Text>
          </React.Fragment>
        ))}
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
  // One line must fit a 320pt phone.
  const maxScale = useWindowDimensions().width < 350 ? 1 : MAX_SCALE;
  const scale = Math.max(1, Math.min(fontScale, maxScale));
  // Keeps the last one on screen while it slides shut.
  const [last, setLast] = React.useState(occasion);
  if (occasion && occasion !== last) setLast(occasion);
  const wrap = (last?.times.length ?? 0) > 2;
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
      <View style={{ height: full }}><Strip maxScale={maxScale} occasion={last} scale={scale} wrap={wrap} /></View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  strip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // Three jamaats or more: the times go on a line of their own.
  wrapped: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center' },
  // Option A: part of the green surface. Option B: a plain ivory band.
  green: { marginHorizontal: spacing.side, borderBottomWidth: 1, borderBottomColor: '#e6c67f33' },
  ivory: { backgroundColor: board.ivory, paddingHorizontal: spacing.side },
  name: { ...font.medium, color: panels ? board.ink : '#ffffff', fontSize: 16, lineHeight: 22, includeFontPadding: false },
  nameInLine: { flex: 1 },
  times: { flexDirection: 'row', alignItems: 'baseline' },
  time: { ...font.strong, color: panels ? board.ink : '#ffffff', fontSize: 17, lineHeight: 22, includeFontPadding: false, textAlign: 'right' },
  and: { ...font.medium, color: panels ? board.softInk : '#c9d8d0', fontSize: 15, lineHeight: 22, includeFontPadding: false, textAlign: 'center' },
  past: { ...font.medium, color: panels ? '#6b7a71' : '#a9bdb4' },
});
