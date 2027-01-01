import React from 'react';
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, tabular } from '@/components/home/homeText';
import type { HomeOccasion } from '@/hooks/useHomePrayer';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const { colours, spacing } = HOMEPAGE;
const design = HOMEPAGE.topDesign === 'mixed' ? 'picture' : HOMEPAGE.topDesign;
const HEIGHT = { picture: 76, centred: 74, compact: 40 }[design];
const TIME_WIDTH = design === 'centred' ? 74 : 48;
const MAX_SCALE = 1.15;

function Strip({ occasion, maxScale, scale, wrap }: { occasion: HomeOccasion; maxScale: number; scale: number; wrap: boolean }) {
  const { name, when, day, times } = occasion;
  const limit = { maxFontSizeMultiplier: maxScale, numberOfLines: 1 } as const;
  return (
    <View
      accessible
      accessibilityLabel={`${name} ${when}, ${day}. ${times.map((entry) => `${times.length > 1 ? `${entry.label} jamaat` : 'Jamaat'} ${entry.time}${entry.state === 'past' ? ', has started' : ''}`).join('. ')}`}
      style={[styles.strip, styles[design], wrap && styles.wrapped]}
    >
      {design === 'picture' ? <LinearGradient colors={['#0b211d00', '#0b211dc7', '#0b211df2']} style={StyleSheet.absoluteFill} /> : null}
      <Text {...limit} adjustsFontSizeToFit style={[styles.name, !wrap && design !== 'centred' && styles.nameInLine]}>{`${name} ${when}`}</Text>
      <View style={styles.times}>
        {times.map((entry, index) => (
          <React.Fragment key={entry.time}>
            {index > 0 ? (
              <Text {...limit} style={[styles.and, { minWidth: 38 * scale }]}>{design === 'centred' ? '|' : index === times.length - 1 ? 'and' : ','}</Text>
            ) : null}
            {/* Android can measure this font too narrow, so each time has a set width. */}
            <Text {...limit} style={[styles.time, tabular, { minWidth: TIME_WIDTH * scale }, entry.state === 'past' && styles.past]}>{entry.time}</Text>
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

/**
 * Jummah (or Eid). It is there from the first frame on the days that need it,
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
  // Written over the foot of the picture.
  picture: { alignItems: 'flex-end', paddingHorizontal: spacing.side, paddingBottom: 9 },
  // Its own line on the middle, with the times large.
  centred: { flexDirection: 'column', justifyContent: 'center', gap: 1, backgroundColor: colours.emerald },
  // The first line of the prayer times.
  compact: { paddingHorizontal: spacing.side + 7, backgroundColor: colours.emerald, borderBottomWidth: 1, borderBottomColor: '#e6c67f40' },
  name: design === 'centred'
    ? { ...font.medium, color: colours.goldLight, fontSize: 14.5, lineHeight: 20, includeFontPadding: false, alignSelf: 'stretch', textAlign: 'center' }
    : { ...font.medium, color: design === 'compact' ? colours.goldLight : '#ffffff', fontSize: 16, lineHeight: 22, includeFontPadding: false },
  nameInLine: { flex: 1 },
  times: { flexDirection: 'row', alignItems: 'baseline' },
  time: { ...font.strong, color: '#ffffff', fontSize: design === 'centred' ? 25 : 17, lineHeight: design === 'centred' ? 32 : 22, includeFontPadding: false, textAlign: design === 'centred' ? 'center' : 'right' },
  and: { ...font.medium, color: '#c9d8d0', fontSize: 15, lineHeight: 22, includeFontPadding: false, textAlign: 'center' },
  past: { ...font.medium, color: '#a9bdb4' },
});
