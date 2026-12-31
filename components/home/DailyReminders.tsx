import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  readLabel: string;
};

/** Longer passages open in the reader instead. Arabic is never cut short. */
const LONGEST_ARABIC = 240;
const scale = { maxFontSizeMultiplier: PAGE_MAX_SCALE } as const;

type Props = { items: DailyReminder[]; palette: PagePalette; onOpen: (key: DailyReminder['key']) => void };

/** The verse sits on the page colour and the hadith on a deeper band, so the two are never confused. */
export const DailyReminders = React.memo(function DailyReminders({ items, palette, onOpen }: Props) {
  if (items.length === 0) return null;
  return (
    <View>
      <Text {...scale} accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{HOMEPAGE.reminders.title}</Text>
      {items.map((item) => (
        <Pressable
          key={item.key}
          accessibilityHint={item.readLabel}
          accessibilityLabel={[item.label, item.narrator, item.text, item.source].filter(Boolean).join('. ')}
          accessibilityRole="button"
          onPress={() => onOpen(item.key)}
          style={({ pressed }) => [styles.item, item.key === 'hadith' && { backgroundColor: palette.band }, pressed && styles.pressed]}
        >
          <View style={styles.labels}>
            <Text {...scale} style={[styles.label, { color: palette.accent }]}>{item.label}</Text>
            <Text maxFontSizeMultiplier={1.3} style={[styles.urdu, { color: palette.accent }]}>{item.labelUrdu}</Text>
          </View>
          {item.arabic && item.arabic.length <= LONGEST_ARABIC ? (
            <Text maxFontSizeMultiplier={1.3} style={[styles.arabic, { color: palette.text }]}>{item.arabic}</Text>
          ) : null}
          {item.narrator ? <Text {...scale} style={[styles.narrator, { color: palette.softText }]}>{item.narrator}</Text> : null}
          <Text {...scale} style={[styles.text, { color: palette.text }]}>{item.text}</Text>
          {item.source ? <Text {...scale} style={[styles.source, { color: palette.softText }]}>{item.source}</Text> : null}
          <View style={[styles.read, { borderTopColor: palette.cardLine }]}>
            <Text {...scale} style={[styles.readText, { color: palette.accent }]}>{item.readLabel}</Text>
            <ChevronRight color={palette.accent} size={20} strokeWidth={1.8} />
          </View>
        </Pressable>
      ))}
    </View>
  );
});

const { side } = HOMEPAGE.spacing;
const styles = StyleSheet.create({
  title: { ...font.serif, fontSize: 22, lineHeight: 30, paddingHorizontal: side, paddingTop: 22 },
  item: { paddingHorizontal: side, paddingTop: 12, paddingBottom: 4 },
  labels: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: { ...font.bold, flex: 1.7, fontSize: 16.5, lineHeight: 22 },
  urdu: { flex: 1, fontFamily: HOMEPAGE.text.urdu, fontSize: 16, lineHeight: 40, textAlign: 'right', writingDirection: 'rtl' },
  // The marks above and below Indo-Pak Arabic need about twice the letter size.
  arabic: { fontFamily: HOMEPAGE.text.arabic, fontSize: 29, lineHeight: 62, textAlign: 'right', writingDirection: 'rtl', marginTop: 4, marginBottom: 6 },
  narrator: { ...font.regular, fontSize: 17, lineHeight: 25, marginTop: 4 },
  text: { ...font.regular, fontSize: 19, lineHeight: 29, marginTop: 4 },
  source: { ...font.regular, fontSize: 16, lineHeight: 22, marginTop: 8 },
  read: { minHeight: 48, flexDirection: 'row', alignItems: 'center', marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  readText: { ...font.bold, flex: 1, fontSize: 17 },
  pressed: { opacity: 0.6 },
});
