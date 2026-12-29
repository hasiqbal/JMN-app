import React from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HOMEPAGE, type SkyName } from '@/constants/homepageConfig';
import type { HomeLayout } from '@/components/home/homeLayout';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** An eased curve, so there is no visible line where the picture meets the green. */
const FADE_CURVE = [0, 0.02, 0.09, 0.22, 0.4, 0.6, 0.78, 0.91, 0.98, 1];

const alpha = (hex: string, opacity: number) =>
  `${hex.slice(0, 7)}${Math.round(Math.max(0, Math.min(1, opacity)) * 255).toString(16).padStart(2, '0')}`;

/** Darkens or lightens one layer without touching the picture file. */
function brightnessOverlay(brightness: number) {
  if (brightness === 1) return null;
  return brightness < 1
    ? { tintColor: '#000000', opacity: Math.min(1, 1 - brightness) }
    : { tintColor: '#ffffff', opacity: Math.min(1, brightness - 1) };
}

function Picture({ name, layout, onReady }: { name: SkyName; layout: HomeLayout; onReady: () => void }) {
  const sky = HOMEPAGE.skies[name];
  const waiting = React.useRef(2);
  const loaded = () => {
    waiting.current -= 1;
    if (waiting.current === 0) onReady();
  };
  const place = [styles.layer, layout.image];
  const skyTone = brightnessOverlay(sky.skyBrightness);
  const masjidTone = brightnessOverlay(sky.masjidBrightness);
  const [shadeTop, shadeLow] = sky.shade;
  const clear = alpha(shadeLow, 0);
  const low = layout.shadeEnd - (layout.oneLineStatus ? 32 : 38);

  return (
    <>
      <Image source={sky.sky} style={place} contentFit="fill" onLoad={loaded} onError={loaded} />
      {skyTone ? <Image source={sky.sky} style={[place, { opacity: skyTone.opacity }]} tintColor={skyTone.tintColor} contentFit="fill" /> : null}
      <Image source={sky.masjid} style={place} contentFit="fill" onLoad={loaded} onError={loaded} />
      {masjidTone ? <Image source={sky.masjid} style={[place, { opacity: masjidTone.opacity }]} tintColor={masjidTone.tintColor} contentFit="fill" /> : null}
      {sky.light && sky.lightStrength > 0
        ? <Image source={sky.light} style={[place, { opacity: Math.min(1, sky.lightStrength) }]} contentFit="fill" />
        : null}
      <LinearGradient
        colors={[layout.oneLineStatus ? shadeLow : shadeTop, layout.oneLineStatus ? shadeLow : shadeTop, shadeLow, clear]}
        locations={[0, Math.min(100, low - 2) / layout.shadeEnd, low / layout.shadeEnd, 1]}
        style={[styles.shade, { height: layout.shadeEnd }]}
      />
    </>
  );
}

type Entry = { id: number; name: SkyName; opacity: Animated.Value };

/**
 * The sky and masjid. When the prayer changes, the new picture is laid over the
 * old one and faded in. Both are framed identically, so only the light moves.
 */
export const MasjidBackdrop = React.memo(function MasjidBackdrop({ sky, layout }: { sky: SkyName; layout: HomeLayout }) {
  const reducedMotion = useReducedMotion();
  const [entries, setEntries] = React.useState<Entry[]>(() => [{ id: 0, name: sky, opacity: new Animated.Value(1) }]);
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

  const { emerald } = HOMEPAGE.colours;
  return (
    <View
      style={[styles.frame, { height: layout.fadeEnd + 1 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {entries.map((entry) => (
        <Animated.View key={entry.id} style={[StyleSheet.absoluteFill, { opacity: entry.opacity }]}>
          <Picture name={entry.name} layout={layout} onReady={() => { if (entry.id > 0) reveal(entry); }} />
        </Animated.View>
      ))}
      <LinearGradient
        colors={FADE_CURVE.map((step) => alpha(emerald, step * HOMEPAGE.hero.fadeOpacity)) as [string, string, ...string[]]}
        style={[styles.shade, { top: layout.fadeStart, height: layout.fadeEnd - layout.fadeStart + 1 }]}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  frame: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden', pointerEvents: 'none' },
  layer: { position: 'absolute' },
  shade: { position: 'absolute', top: 0, left: 0, right: 0 },
});
