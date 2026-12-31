import React from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import ChevronDown from 'lucide-react-native/dist/esm/icons/chevron-down';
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
import { useSheetMotion } from '@/hooks/useSheetMotion';
import type { HomeRow } from '@/services/homePrayerView';
import { getPrayersWithoutReminders, setPrayerReminders } from '@/services/prayerReminderChoices';
import { tick } from '@/services/touchFeedback';

export type PrayerDetails = {
  row: HomeRow;
  tomorrow?: HomeRow;
  /** "Current prayer", "Next prayer" or empty. */
  status: string;
  /** Set when the jamaat moves in the coming weeks. */
  change: { day: string; time: string } | null;
  week: { day: string; begins: string; jamaats: string[] }[];
};
type Props = { details: PrayerDetails | null; onClose: () => void; onReminders: () => void };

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
      <View style={styles.optionText}>
        <Text {...limit} style={styles.optionTitle}>{`${label} reminders`}</Text>
        <Text {...limit} style={styles.optionNote}>{on === false ? 'Off for this prayer' : 'Adhaan and jamaat alerts'}</Text>
      </View>
      <Switch
        {...(Platform.OS === 'web' ? { activeThumbColor: '#ffffff' } : null)}
        accessibilityLabel={`${label} reminders`}
        disabled={on === null}
        ios_backgroundColor="#cfcbb9"
        onValueChange={change}
        thumbColor="#ffffff"
        trackColor={{ false: '#b9b6a5', true: board.current }}
        value={on ?? true}
      />
    </View>
  );
}

function Times({ label, begins, jamaats, tone }: { label: string; begins: string; jamaats: string[]; tone?: 'later' | 'small' }) {
  const text = [tone === 'later' && styles.later, tone === 'small' && styles.small];
  return (
    <View accessible accessibilityLabel={`${label}. Begins ${begins}. Jamaat ${jamaats.join(' and ')}`} style={[styles.row, tone === 'small' && styles.rowSmall]}>
      <Text {...limit} style={[styles.label, text]}>{label}</Text>
      <Text {...limit} style={[styles.time, tabular, text]}>{begins}</Text>
      <View style={styles.column}>
        {jamaats.map((time) => <Text {...limit} key={time} style={[styles.time, tabular, text]}>{time}</Text>)}
      </View>
    </View>
  );
}
const jamaatsOf = (row: HomeRow) => (row.secondJamaat ? [row.jamaat, row.secondJamaat] : [row.jamaat]);

/** Opened by tapping a prayer. Everything needed day to day is already on the timetable itself. */
export function PrayerSheet({ details, onClose, onReminders }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { mounted, dimStyle, sheetStyle, dragHandlers } = useSheetMotion(!!details, onClose);
  // Keeps the words in place while the sheet slides away.
  const [shown, setShown] = React.useState(details);
  const [weekOpen, setWeekOpen] = React.useState(false);
  if (details && details !== shown) {
    setShown(details);
    if (details.row.key !== shown?.row.key) setWeekOpen(false);
  }

  if (!mounted || !shown) return null;
  const { row, tomorrow, status, change, week } = shown;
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
            <View style={styles.icon}><Icon color={colours.goldLight} size={25} strokeWidth={1.75} /></View>
            <View style={styles.titleText}>
              <Text {...limit} accessibilityRole="header" style={styles.title}>{row.label}</Text>
              {status ? <Text {...limit} style={styles.status}>{status}</Text> : null}
            </View>
          </View>
        </View>

        <ScrollView bounces={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 12) + 4 }} showsVerticalScrollIndicator={false} style={styles.body}>
          <View style={styles.head}>
            <Text {...limit} style={[styles.heading, styles.headingDay]}>Day</Text>
            <Text {...limit} style={styles.heading}>Begins</Text>
            <Text {...limit} style={styles.heading}>Jamaat</Text>
          </View>
          <Times begins={row.begins} jamaats={jamaatsOf(row)} label="Today" />
          {tomorrow ? (
            <Times
              begins={tomorrow.begins}
              jamaats={jamaatsOf(tomorrow)}
              label={tomorrow.label === row.label ? 'Tomorrow' : `Tomorrow, ${tomorrow.label}`}
              tone="later"
            />
          ) : null}

          {change ? (
            <View style={styles.option}>
              <Text {...limit} style={styles.changeText}>{`Jamaat changes to ${change.time} on ${change.day}`}</Text>
            </View>
          ) : null}

          {week.length > 1 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: weekOpen }}
                onPress={() => { tick(); setWeekOpen(!weekOpen); }}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Text {...limit} style={[styles.optionTitle, styles.optionText]}>{`Next ${week.length} days`}</Text>
                <View style={weekOpen && styles.turned}><ChevronDown color={colours.emerald} size={22} strokeWidth={2} /></View>
              </Pressable>
              {weekOpen ? week.map((day) => (
                <Times key={day.day} begins={day.begins} jamaats={day.jamaats} label={day.day} tone="small" />
              )) : null}
            </>
          ) : null}

          <ReminderSwitch key={row.key} label={row.label} prayer={row.key} />
          <Pressable accessibilityRole="button" onPress={onReminders} style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
            <Text {...limit} style={[styles.optionTitle, styles.optionText]}>Adhaan and sound settings</Text>
            <ChevronRight color={colours.emerald} size={22} strokeWidth={2} />
          </Pressable>
        </ScrollView>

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
    backgroundColor: board.ivory, borderTopLeftRadius: 14, borderTopRightRadius: 14, overflow: 'hidden',
  },
  top: { paddingHorizontal: spacing.side, paddingTop: 10, paddingBottom: 14 },
  handle: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: '#17413a40', marginBottom: 14 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 13, marginRight: 46 },
  icon: { width: 46, height: 46, borderRadius: 10, backgroundColor: colours.emerald, alignItems: 'center', justifyContent: 'center' },
  titleText: { flex: 1 },
  title: { ...font.serifBold, color: board.ink, fontSize: 25, lineHeight: 31 },
  status: { ...font.medium, color: board.tomorrow, fontSize: 14.5, lineHeight: 20 },
  body: { flexGrow: 0, paddingHorizontal: spacing.side },
  head: { flexDirection: 'row', paddingBottom: 6 },
  heading: { ...font.bold, width: 88, color: board.softInk, fontSize: 13, lineHeight: 18, textAlign: 'right' },
  headingDay: { flex: 1, textAlign: 'left' },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 11, borderTopWidth: 1, borderTopColor: board.line },
  rowSmall: { paddingVertical: 7, borderTopWidth: 0 },
  label: { ...font.bold, flex: 1, color: board.ink, fontSize: 17, lineHeight: 25 },
  column: { width: 88 },
  time: { ...font.strong, width: 88, color: board.ink, fontSize: 19, lineHeight: 25, textAlign: 'right' },
  later: { color: board.tomorrow },
  small: { ...font.medium, fontSize: 15.5, lineHeight: 22 },
  changeText: { ...font.medium, flex: 1, color: board.ink, fontSize: 15.5, lineHeight: 22 },
  option: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: board.line },
  optionText: { flex: 1 },
  optionTitle: { ...font.bold, color: board.ink, fontSize: 16, lineHeight: 22 },
  optionNote: { ...font.regular, color: board.softInk, fontSize: 14, lineHeight: 19 },
  turned: { transform: [{ rotate: '180deg' }] },
  close: { position: 'absolute', top: 18, right: 10, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
