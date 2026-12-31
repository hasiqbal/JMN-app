import React from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { HOMEPAGE, type SkyName } from '@/constants/homepageConfig';
import type { HomeLayout } from '@/components/home/homeLayout';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** Darkens or lightens one layer without touching the picture file. */
function brightnessOverlay(brightness: number) {
  if (brightness === 1) return null;
  return brightness < 1
    ? { tintColor: '#000000', opacity: Math.min(1, 1 - brightness) }
    : { tintColor: '#ffffff', opacity: Math.min(1, brightness - 1) };
}

const AnimatedImage = Animated.createAnimatedComponent(Image);
/** The clouds cross the spare width of the sky once, then rest to save the battery. */
const DRIFT_MS = 60_000;

function Picture({ name, layout, drift, onReady }: { name: SkyName; layout: HomeLayout; drift: Animated.Value; onReady: () => void }) {
  const sky = HOMEPAGE.skies[name];
  const waiting = React.useRef(2);
  const loaded = () => {
    waiting.current -= 1;
    if (waiting.current === 0) onReady();
  };
  const skyPlace = [styles.layer, layout.sky, {
    transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -layout.sky.left] }) }],
  }];
  const masjidPlace = [styles.layer, layout.masjid];
  const skyTone = brightnessOverlay(sky.skyBrightness);
  const masjidTone = brightnessOverlay(sky.masjidBrightness);

  return (
    <>
      <AnimatedImage source={sky.sky} style={skyPlace} contentFit="fill" onLoad={loaded} onError={loaded} />
      {skyTone ? <AnimatedImage source={sky.sky} style={[skyPlace, { opacity: skyTone.opacity }]} tintColor={skyTone.tintColor} contentFit="fill" /> : null}
      <Image source={sky.masjid} style={masjidPlace} contentFit="fill" onLoad={loaded} onError={loaded} />
      {masjidTone ? <Image source={sky.masjid} style={[masjidPlace, { opacity: masjidTone.opacity }]} tintColor={masjidTone.tintColor} contentFit="fill" /> : null}
      {sky.light && sky.lightStrength > 0
        ? <Image source={sky.light} style={[masjidPlace, { opacity: Math.min(1, sky.lightStrength) }]} contentFit="fill" />
        : null}
    </>
  );
}

type Entry = { id: number; name: SkyName; opacity: Animated.Value };

/**
 * The sky and masjid. When the prayer changes, the new picture is laid over the
 * old one and faded in. Both are framed identically, so only the light moves.
 */
export const MasjidBackdrop = React.memo(function MasjidBackdrop({ sky, layout, moving }: { sky: SkyName; layout: HomeLayout; moving: boolean }) {
  const reducedMotion = useReducedMotion();
  const [entries, setEntries] = React.useState<Entry[]>(() => [{ id: 0, name: sky, opacity: new Animated.Value(1) }]);
  // The clouds move once each time the page is opened, by day and dusk. Stars stay still.
  const [drift] = React.useState(() => new Animated.Value(0));
  const drifting = moving && !reducedMotion && sky !== 'isha' && sky !== 'fajr';
  React.useEffect(() => {
    if (!drifting) return;
    const animation = Animated.timing(drift, { toValue: 1, duration: DRIFT_MS, easing: Easing.out(Easing.sin), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [drift, drifting]);

  const newest = entries[entries.length - 1];
  if (newest.name !== sky) {
    setEntries([...entries.slice(-1), { id: newest.id + 1, name: sky, opacity: new Animated.Value(0) }]);
  }

  const reveal = React.useCallback((entry: Entry) => {
    Animated.timing(entry.opacity, {
      toValue: 1,
      duration: reducedMotion ? 0 : HOMEPAGE.skyChangeMs,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setEntries((current) => current.filter((item) => item.id >= entry.id));
    });
  }, [reducedMotion]);

  return (
    <View
      style={[styles.frame, { height: layout.pictureHeight }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {entries.map((entry) => (
        <Animated.View key={entry.id} style={[StyleSheet.absoluteFill, { opacity: entry.opacity }]}>
          <Picture name={entry.name} layout={layout} drift={drift} onReady={() => { if (entry.id > 0) reveal(entry); }} />
        </Animated.View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  frame: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', pointerEvents: 'none' },
  layer: { position: 'absolute' },
});
