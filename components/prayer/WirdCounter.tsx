import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Check from 'lucide-react-native/dist/esm/icons/check';
import Maximize2 from 'lucide-react-native/dist/esm/icons/maximize-2';
import X from 'lucide-react-native/dist/esm/icons/x';
import { Photo } from '@/components/ui/Photo';
import { Text } from '@/components/ui/Text';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { tick } from '@/services/touchFeedback';
import { useAlert } from '@/template';

const TARGETS = [100, 300, 500, 1000];
const limit = { maxFontSizeMultiplier: 1.3 } as const;

/** `id` is part of the saved counts' names, so it must never change. */
export type WirdCounterInfo = { id: 'durood' | 'istighfar' | 'tawhid'; title: string; caption: string; image: ImageSourcePropType };
type Props = {
  info: WirdCounterInfo;
  todayKey: string;
  dismissed: Set<string>;
  onDismiss: (id: string) => void;
};

/** Saves shortly after the last tap, and at once when the counter closes. */
function useSavedCount(key: string) {
  const [count, setCount] = useState<number | null>(null);
  const unsaved = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (unsaved.current === null) return;
    void AsyncStorage.setItem(key, unsaved.current).catch(() => undefined);
    unsaved.current = null;
  }, [key]);
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key)
      .then((value) => { if (mounted) setCount(Number.parseInt(value ?? '', 10) || 0); })
      .catch(() => { if (mounted) setCount(0); });
    return () => { mounted = false; flush(); };
  }, [flush, key]);
  const save = useCallback((next: number) => {
    setCount(next);
    unsaved.current = String(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 180);
  }, [flush]);
  return [count, save] as const;
}

export const WirdCounter = memo(function WirdCounter({ info, todayKey, dismissed, onDismiss }: Props) {
  const cardId = `${info.id}-${todayKey}`;
  const [count, saveCount] = useSavedCount(`${info.id}_count_${todayKey}`);
  const [level, setLevel] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { showAlert } = useAlert();
  const reducedMotion = useReducedMotion();
  const press = useRef(new Animated.Value(1)).current;
  const latest = useRef(0);
  latest.current = count ?? 0;

  const levelKey = `${info.id}_level_persist`;
  useEffect(() => {
    AsyncStorage.getItem(levelKey).then((value) => setLevel(Math.min(Number.parseInt(value ?? '', 10) || 0, TARGETS.length - 1))).catch(() => undefined);
  }, [levelKey]);

  if (count === null || dismissed.has(cardId)) return null;
  const target = TARGETS[level];
  const done = count >= target;

  const tap = () => {
    if (latest.current >= target) return;
    latest.current += 1;
    saveCount(latest.current);
    if (latest.current === target) tick();
    if (reducedMotion) return;
    press.stopAnimation();
    press.setValue(0.96);
    Animated.spring(press, { toValue: 1, useNativeDriver: true, speed: 40 }).start();
  };
  const chooseLevel = (index: number) => {
    setLevel(index);
    void AsyncStorage.setItem(levelKey, String(index)).catch(() => undefined);
  };
  const finish = () => { setExpanded(false); onDismiss(cardId); };
  const complete = () => {
    if (done) { finish(); return; }
    // The pop-up closes first: on iPhones a message cannot appear over it.
    setExpanded(false);
    showAlert(`Finish ${info.title} for today?`, `You have counted ${count} of ${target}. It returns tomorrow.`, [
      { text: 'Keep counting', style: 'cancel' },
      { text: 'Finish', onPress: finish },
    ]);
  };

  const face = (large: boolean) => (
    <View style={[styles.shade, large && styles.shadeLarge]}>
      <View style={styles.titleRow}>
        <Text {...limit} numberOfLines={1} style={[styles.title, large && styles.titleLarge]}>{info.id === 'durood' ? `${info.title} ﷺ` : info.title}</Text>
        {large ? (
          <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setExpanded(false)} style={styles.close}>
            <X color="#ffffff" size={22} strokeWidth={1.75} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityHint={done ? undefined : 'Adds one'}
        accessibilityLabel={`${info.title}, ${count} of ${target} today`}
        accessibilityRole="button"
        accessibilityState={{ disabled: done }}
        disabled={done}
        onPress={tap}
      >
        <Animated.View style={[styles.panel, large && styles.panelLarge, { transform: [{ scale: press }] }]}>
          <Text maxFontSizeMultiplier={1.15} style={[styles.count, large && styles.countLarge]}>{count}</Text>
          <Text {...limit} style={styles.target}>{done ? `All ${target} complete` : `of ${target} today`}</Text>
          <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(100, (count / target) * 100)}%` }]} /></View>
          <Text {...limit} style={styles.hint}>{done ? 'Choose a higher number to continue' : 'Tap here to count'}</Text>
        </Animated.View>
      </Pressable>

      <View style={styles.levels}>
        {TARGETS.map((value, index) => (
          <Pressable
            key={value}
            accessibilityLabel={`Count to ${value}`}
            accessibilityRole="button"
            accessibilityState={{ selected: index === level }}
            onPress={() => chooseLevel(index)}
            style={[styles.level, index === level && styles.levelOn]}
          >
            <Text maxFontSizeMultiplier={1.15} style={[styles.levelText, index === level && styles.levelTextOn]}>{value}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={complete} style={({ pressed }) => [styles.action, done && styles.actionDone, pressed && styles.pressed]}>
          <Check color={done ? Colors.goldButtonText : '#ffffff'} size={17} strokeWidth={2} />
          <Text maxFontSizeMultiplier={1.15} style={[styles.actionText, done && styles.actionTextDone]}>Complete</Text>
        </Pressable>
        {large ? null : (
          <Pressable accessibilityLabel={`Expand ${info.title}`} accessibilityRole="button" onPress={() => setExpanded(true)} style={({ pressed }) => [styles.expand, pressed && styles.pressed]}>
            <Maximize2 color="#ffffff" size={17} strokeWidth={1.75} />
          </Pressable>
        )}
      </View>

      <Text {...limit} style={styles.caption}>{info.caption}</Text>
    </View>
  );

  return (
    <>
      <Photo imageStyle={styles.image} source={info.image} style={styles.tile}>{face(false)}</Photo>
      <Modal animationType="fade" navigationBarTranslucent onRequestClose={() => setExpanded(false)} statusBarTranslucent transparent visible={expanded}>
        <View style={styles.backdrop}>
          <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={() => setExpanded(false)} style={StyleSheet.absoluteFill} />
          <Photo imageStyle={styles.image} source={info.image} style={styles.large}>{face(true)}</Photo>
        </View>
      </Modal>
    </>
  );
});

const styles = StyleSheet.create({
  tile: { width: 258, borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.forestDeep },
  image: { borderRadius: Radius.lg },
  shade: { flex: 1, gap: 10, padding: 12, backgroundColor: '#0c1f1ab8' },
  shadeLarge: { gap: 14, padding: 18, paddingTop: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', minHeight: 30 },
  title: { fontFamily: Fonts.semibold, flex: 1, color: '#ffffff', fontSize: 17, lineHeight: 28 },
  titleLarge: { fontFamily: Fonts.heading, fontSize: 22, lineHeight: 34 },
  close: { width: 48, height: 48, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  panel: { alignItems: 'stretch', paddingHorizontal: 14, paddingVertical: 10, borderRadius: Radius.md, backgroundColor: '#ffffff24' },
  panelLarge: { paddingVertical: 30 },
  count: { fontFamily: Fonts.bold, color: '#ffffff', fontSize: 40, lineHeight: 48, textAlign: 'center', fontVariant: ['lining-nums', 'tabular-nums'] },
  countLarge: { fontSize: 76, lineHeight: 88 },
  target: { fontFamily: Fonts.medium, color: '#ffffff', fontSize: 14.5, lineHeight: 20, textAlign: 'center' },
  track: { height: 5, marginTop: 9, borderRadius: 3, overflow: 'hidden', backgroundColor: '#ffffff38' },
  fill: { height: 5, borderRadius: 3, backgroundColor: Colors.goldButton },
  hint: { color: '#e6ece8', fontSize: 13.5, lineHeight: 19, marginTop: 7, textAlign: 'center' },
  levels: { flexDirection: 'row', gap: 4, padding: 3, borderRadius: Radius.md, backgroundColor: '#0a1512a6' },
  level: { flex: 1, minHeight: 42, justifyContent: 'center', borderRadius: Radius.sm },
  levelOn: { backgroundColor: '#f8f4e8' },
  levelText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 14.5, lineHeight: 20, textAlign: 'center', fontVariant: ['lining-nums', 'tabular-nums'] },
  levelTextOn: { color: Colors.forest },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14,
    borderRadius: Radius.md, borderWidth: 1, borderColor: '#ffffff80', backgroundColor: '#0a151266',
  },
  actionDone: { backgroundColor: Colors.goldButton, borderColor: Colors.goldButton },
  actionText: { fontFamily: Fonts.semibold, flex: 1, color: '#ffffff', fontSize: 15, lineHeight: 20 },
  actionTextDone: { color: Colors.goldButtonText },
  expand: { width: 46, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: '#ffffff80', backgroundColor: '#0a151266' },
  pressed: { opacity: 0.6 },
  caption: { color: '#ffffff', fontSize: 13.5, lineHeight: 19 },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: '#04100bb3' },
  large: { width: '100%', maxWidth: 400, borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.forestDeep },
});
