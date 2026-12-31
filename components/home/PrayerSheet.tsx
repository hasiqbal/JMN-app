import React from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Bell from 'lucide-react-native/dist/esm/icons/bell';
import X from 'lucide-react-native/dist/esm/icons/x';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, plain, tabular } from '@/components/home/homeText';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { HomeRow } from '@/services/homePrayerView';

export type PrayerDetails = {
  row: HomeRow;
  tomorrow?: HomeRow;
  /** "Current prayer", "Next prayer" or empty. */
  status: string;
  /** Set when the jamaat moves in the coming weeks. */
  change: { day: string; time: string } | null;
};
type Props = { details: PrayerDetails | null; onClose: () => void; onReminders: () => void };

const { board, colours, spacing } = HOMEPAGE;
const limit = { maxFontSizeMultiplier: 1.3 } as const;

/** Opened by tapping a prayer. Everything needed day to day is already on the timetable itself. */
export function PrayerSheet({ details, onClose, onReminders }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [open] = React.useState(() => new Animated.Value(0));
  // Keeps the words in place while the sheet slides away.
  const [shown, setShown] = React.useState(details);
  if (details && details !== shown) setShown(details);

  const visible = !!details;
  React.useEffect(() => {
    Animated.timing(open, {
      toValue: visible ? 1 : 0,
      duration: reducedMotion ? 0 : visible ? 280 : 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => { if (finished && !visible) setShown(null); });
  }, [open, reducedMotion, visible]);

  if (!shown) return null;
  const { row, tomorrow, status, change } = shown;
  const line = (label: string, from: HomeRow, style?: object) => (
    <View accessible style={styles.row}>
      <Text {...limit} style={[styles.label, style]}>{label}</Text>
      <Text {...limit} style={[styles.time, tabular, style]}>{from.begins}</Text>
      <View style={styles.column}>
        <Text {...limit} style={[styles.time, tabular, style]}>{from.jamaat}</Text>
        {from.secondJamaat ? <Text {...limit} style={[styles.time, tabular, style]}>{from.secondJamaat}</Text> : null}
      </View>
    </View>
  );

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: open }]}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.sheet, {
          paddingBottom: Math.max(insets.bottom, 12) + 8,
          transform: [{ translateY: open.interpolate({ inputRange: [0, 1], outputRange: [height * 0.6, 0] }) }],
        }]}
      >
        <Text {...limit} accessibilityRole="header" style={styles.title}>{row.label}</Text>
        {status ? <Text {...limit} style={styles.status}>{status}</Text> : null}

        <View style={styles.head}>
          <Text {...limit} style={[styles.heading, styles.headingDay]}>DAY</Text>
          <Text {...limit} style={styles.heading}>BEGINS</Text>
          <Text {...limit} style={styles.heading}>JAMAAT</Text>
        </View>
        {line('Today', row)}
        {tomorrow ? line(tomorrow.label === row.label ? 'Tomorrow' : `Tomorrow, ${tomorrow.label}`, tomorrow, styles.later) : null}

        {change ? (
          <View accessible style={styles.change}>
            <Text {...limit} style={styles.changeText}>{`Jamaat changes to ${change.time} on ${change.day}`}</Text>
          </View>
        ) : null}

        <Pressable
          accessibilityHint="Opens Settings"
          accessibilityRole="button"
          onPress={onReminders}
          style={({ pressed }) => [styles.reminders, pressed && styles.pressed]}
        >
          <Bell color={colours.emerald} size={21} strokeWidth={1.8} />
          <Text {...limit} style={styles.remindersText}>Adhaan and reminder settings</Text>
        </Pressable>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <X color={board.ink} size={23} strokeWidth={2} />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: '#04100bb0' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', maxWidth: 560, marginHorizontal: 'auto',
    paddingHorizontal: spacing.side, paddingTop: 20, backgroundColor: board.ivory, borderTopLeftRadius: 14, borderTopRightRadius: 14,
  },
  title: { ...font.serif, color: board.ink, fontSize: 27, lineHeight: 36, marginRight: 52 },
  status: { ...plain.medium, color: board.tomorrow, fontSize: 16, lineHeight: 22 },
  head: { flexDirection: 'row', marginTop: 16, paddingBottom: 7 },
  heading: { ...plain.bold, width: 92, color: board.softInk, fontSize: 13, lineHeight: 18, letterSpacing: 0.8, textAlign: 'right' },
  headingDay: { flex: 1, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 52, paddingVertical: 13, borderTopWidth: 1, borderTopColor: board.line },
  label: { ...plain.bold, flex: 1, color: board.ink, fontSize: 18, lineHeight: 26 },
  column: { width: 92 },
  time: { ...plain.bold, width: 92, color: board.ink, fontSize: 20, lineHeight: 26, textAlign: 'right' },
  later: { color: board.tomorrow },
  change: { paddingVertical: 14, borderTopWidth: 1, borderTopColor: board.line },
  changeText: { ...plain.medium, color: board.ink, fontSize: 16.5, lineHeight: 24 },
  reminders: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 11, borderTopWidth: 1, borderTopColor: board.line },
  remindersText: { ...plain.bold, flex: 1, color: colours.emerald, fontSize: 16.5, lineHeight: 23 },
  close: { position: 'absolute', top: 14, right: 12, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
