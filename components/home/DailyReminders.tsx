import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';

export type DailyReminder = {
  key: 'verse' | 'hadith';
  arabic: string;
  narrator?: string;
  text: string;
  label: string;
  labelUrdu: string;
  source: string;
  /** Opens the reminder's own page, with Urdu and larger text. */
  openLabel: string;
};

/** Longer passages open in the reader instead. Arabic is never cut short. */
const LONGEST_ARABIC = 240;
const scale = { maxFontSizeMultiplier: PAGE_MAX_SCALE } as const;

type Props = { items: DailyReminder[]; palette: PagePalette; onOpen: (key: DailyReminder['key']) => void; onViewInQuran: () => void };

function Action({ label, onPress, palette }: { label: string; onPress: () => void; palette: PagePalette }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <Text maxFontSizeMultiplier={1.25} style={[styles.actionText, { color: palette.accent }]}>{label}</Text>
      <ChevronRight color={palette.accent} size={18} strokeWidth={1.8} />
    </Pressable>
  );
}

/** The verse sits on the page colour and the hadith on a deeper band, so the two are never confused. */
export const DailyReminders = React.memo(function DailyReminders({ items, palette, onOpen, onViewInQuran }: Props) {
  if (items.length === 0) return null;
  return (
    <View>
      <Text {...scale} accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{HOMEPAGE.reminders.title}</Text>
      {items.map((item) => (
        <View key={item.key} style={[styles.item, item.key === 'hadith' && { backgroundColor: palette.band }]}>
          <Pressable
            accessibilityHint={item.openLabel}
            accessibilityLabel={[item.label, item.narrator, item.text, item.source].filter(Boolean).join('. ')}
            accessibilityRole="button"
            onPress={() => onOpen(item.key)}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <View style={styles.labels}>
              <Text {...scale} style={[styles.label, { color: palette.accent }]}>{item.label}</Text>
              <Text maxFontSizeMultiplier={1.2} style={[styles.urdu, { color: palette.accent }]}>{item.labelUrdu}</Text>
            </View>
            {item.arabic && item.arabic.length <= LONGEST_ARABIC ? (
              <Text maxFontSizeMultiplier={1.3} style={[styles.arabic, { color: palette.text }]}>{item.arabic}</Text>
            ) : null}
            {item.narrator ? <Text {...scale} style={[styles.narrator, { color: palette.softText }]}>{item.narrator}</Text> : null}
            <Text {...scale} style={[styles.text, { color: palette.text }]}>{item.text}</Text>
            {item.source ? <Text {...scale} style={[styles.source, { color: palette.text }]}>{item.source}</Text> : null}
          </Pressable>
          <View style={[styles.actions, { borderTopColor: palette.cardLine }]}>
            {item.key === 'verse' ? <Action label="View in Quran" onPress={onViewInQuran} palette={palette} /> : null}
            <Action label={item.openLabel} onPress={() => onOpen(item.key)} palette={palette} />
          </View>
        </View>
      ))}
    </View>
  );
});

const { side } = HOMEPAGE.spacing;
const styles = StyleSheet.create({
  title: { ...font.serif, fontSize: 23.5, lineHeight: 30, paddingHorizontal: side, paddingTop: 22 },
  item: { paddingHorizontal: side, paddingTop: 12, paddingBottom: 4 },
  labels: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { ...font.bold, flex: 1.5, fontSize: 15.5, lineHeight: 22 },
  urdu: { flex: 1, fontFamily: HOMEPAGE.text.urdu, fontSize: 18, lineHeight: 46, textAlign: 'right', writingDirection: 'rtl' },
  // The marks above and below Indo-Pak Arabic need about twice the letter size.
  arabic: { fontFamily: HOMEPAGE.text.arabic, fontSize: 31, lineHeight: 68, textAlign: 'right', writingDirection: 'rtl', marginTop: 4, marginBottom: 6 },
  narrator: { ...font.regular, fontSize: 16, lineHeight: 25, marginTop: 4 },
  text: { ...font.regular, fontSize: 17, lineHeight: 29, marginTop: 4 },
  source: { ...font.bold, fontSize: 15.5, lineHeight: 23, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 16, marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  action: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center' },
  actionText: { ...font.bold, flex: 1, fontSize: 15.5, lineHeight: 21 },
  pressed: { opacity: 0.6 },
});
