import React from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { useEverySecond } from '@/hooks/useEverySecond';
import { getProgress } from '@/services/homePrayerView';

const DOT = 9;
const LINE = 2.5;

type Props = { from: Date | null; target: Date | null; width: number; running: boolean; still: boolean };

/** How much of the time between the last event and the next has gone. With nothing to measure, it is a plain line. */
export const ProgressLine = React.memo(function ProgressLine({ from, target, width, running, still }: Props) {
  const start = getProgress(from, target, Date.now());
  const [place] = React.useState(() => new Animated.Value(start ?? 0));
  const shown = React.useRef(start ?? 0);

  const follow = React.useCallback((now: number) => {
    const next = getProgress(from, target, now);
    // Moves only when the eye could see it: a quarter of a point.
    if (next === null || Math.abs(next - shown.current) * width < 0.25) return;
    shown.current = next;
    if (still) place.setValue(next);
    else Animated.timing(place, { toValue: next, duration: 450, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [from, place, still, target, width]);
  useEverySecond(running, follow);
  // A new event starts the line again at once, without waiting for the next second.
  React.useEffect(() => follow(Date.now()), [follow]);

  return (
    <View style={styles.area}>
      <View style={styles.track}>
        {start !== null ? (
          <Animated.View style={[styles.fill, { transform: [{ translateX: place.interpolate({ inputRange: [0, 1], outputRange: [-width, 0] }) }] }]} />
        ) : null}
      </View>
      {start !== null ? (
        <Animated.View style={[styles.dot, { transform: [{ translateX: place.interpolate({ inputRange: [0, 1], outputRange: [0, width - DOT] }) }] }]} />
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  area: { height: DOT, justifyContent: 'center' },
  track: { height: LINE, borderRadius: LINE / 2, overflow: 'hidden', backgroundColor: '#ffffff61' },
  fill: { height: LINE, borderRadius: LINE / 2, backgroundColor: HOMEPAGE.colours.goldLight },
  dot: { position: 'absolute', left: 0, width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 2, borderColor: HOMEPAGE.colours.goldLight, backgroundColor: HOMEPAGE.colours.giving },
});
