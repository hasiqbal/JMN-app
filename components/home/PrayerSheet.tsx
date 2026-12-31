import React from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import CloudSun from 'lucide-react-native/dist/esm/icons/cloud-sun';
import Haze from 'lucide-react-native/dist/esm/icons/haze';
import MoonStar from 'lucide-react-native/dist/esm/icons/moon-star';
import Sun from 'lucide-react-native/dist/esm/icons/sun';
import Sunset from 'lucide-react-native/dist/esm/icons/sunset';
import X from 'lucide-react-native/dist/esm/icons/x';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, tabular } from '@/components/home/homeText';
import { Switch } from '@/components/ui/Switch';
import { useSheetMotion } from '@/hooks/useSheetMotion';
import type { HomeRow } from '@/services/homePrayerView';
import { getPrayersWithoutReminders, setPrayerReminders } from '@/services/prayerReminderChoices';
import { tick } from '@/services/touchFeedback';

export type PrayerDetails = {
  row: HomeRow;
  /** Set when the masjid's jamaat for this prayer moves in the coming weeks. */
  change: { from: string; to: string; day: string } | null;
};
type Props = { details: PrayerDetails | null; onClose: () => void; onReminders: () => void; onCalendar: () => void };

const { board, colours, spacing } = HOMEPAGE;
const limit = { maxFontSizeMultiplier: 1.3 } as const;
const ICONS: Record<string, typeof Sun> = { Fajr: Haze, Dhuhr: Sun, Asr: CloudSun, Maghrib: Sunset, Isha: MoonStar };

/** Turns the adhaan and jamaat reminders for one prayer on or off. */
function ReminderSwitch({ prayer, label }: { prayer: string; label: string }) {
  const [on, setOn] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    let mounted = true;
    void getPrayersWithoutReminders().then((off) => { if (mounted) setOn(!off.includes(prayer)); });
    return () => { mounted = false; };
  }, [prayer]);
  const change = (next: boolean) => {
    tick();
    setOn(next);
    void setPrayerReminders(prayer, next).catch(() => setOn(!next));
  };
  return (
    <View style={styles.option}>
      <Text {...limit} style={styles.optionText}>{`${label} reminders`}</Text>
      <Switch accessibilityLabel={`${label} reminders`} disabled={on === null} onValueChange={change} value={on ?? true} />
    </View>
  );
}

function Row({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <Text {...limit} style={styles.optionText}>{label}</Text>
      <ChevronRight color={colours.emerald} size={21} strokeWidth={1.75} />
    </Pressable>
  );
}

/** Opened by tapping a prayer. The times themselves are on the timetable behind it, so they are not repeated here. */
export function PrayerSheet({ details, onClose, onReminders, onCalendar }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { mounted, dimStyle, sheetStyle, dragHandlers } = useSheetMotion(!!details, onClose);
  // Keeps the words in place while the sheet slides away.
  const [shown, setShown] = React.useState(details);
  if (details && details !== shown) setShown(details);

  if (!mounted || !shown) return null;
  const { row, change } = shown;
  const Icon = ICONS[row.key] ?? Sun;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dimStyle]}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal style={[styles.sheet, { maxHeight: height - insets.top - 24 }, sheetStyle]}>
        <View {...dragHandlers} style={styles.top}>
          <View style={styles.handle} />
          <View style={styles.titleLine}>
            <Icon color={colours.goldDeep} size={26} strokeWidth={1.75} />
            <Text {...limit} accessibilityRole="header" style={styles.title}>{row.label}</Text>
          </View>
        </View>

        <ScrollView bounces={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 10) + 2 }} showsVerticalScrollIndicator={false} style={styles.body}>
          {change ? (
            <View accessible style={styles.change}>
              <Text {...limit} style={styles.changeLabel}>Upcoming Jamaat change</Text>
              <Text {...limit} style={[styles.changeTimes, tabular]}>{`From ${change.from} to ${change.to}`}</Text>
              <Text {...limit} style={styles.changeDay}>{change.day}</Text>
            </View>
          ) : null}
          <ReminderSwitch key={row.key} label={row.label} prayer={row.key} />
          <Row label="Adhaan and sound settings" onPress={onReminders} />
          <Row label="View prayer calendar" onPress={onCalendar} />
        </ScrollView>

        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <X color={board.softInk} size={22} strokeWidth={1.75} />
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  dim: { backgroundColor: '#04100b80' },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', maxWidth: 560, marginHorizontal: 'auto',
    backgroundColor: board.ivory, borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: 'hidden',
  },
  top: { paddingHorizontal: spacing.side, paddingTop: 9, paddingBottom: 10 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#17413a38', marginBottom: 11 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 11, marginRight: 46 },
  title: { ...font.serifBold, flex: 1, color: colours.emerald, fontSize: 24, lineHeight: 31, includeFontPadding: false },
  body: { flexGrow: 0, paddingHorizontal: spacing.side },
  change: { paddingBottom: 14 },
  changeLabel: { ...font.medium, color: board.softInk, fontSize: 14.5, lineHeight: 20 },
  changeTimes: { ...font.strong, color: board.ink, fontSize: 19, lineHeight: 27, marginTop: 1 },
  changeDay: { ...font.regular, color: board.ink, fontSize: 15.5, lineHeight: 22 },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: board.line },
  optionText: { ...font.medium, flex: 1, color: board.ink, fontSize: 16, lineHeight: 22 },
  close: { position: 'absolute', top: 12, right: 8, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
