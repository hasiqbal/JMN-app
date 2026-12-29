import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';

export type DailyReminder = {
  key: 'verse' | 'hadith';
  arabic: string;
  text: string;
  label: string;
  labelUrdu: string;
  source: string;
};

/** Long passages open in the reader instead. Arabic is never cut short. */
const LONGEST_ARABIC = 240;

type Props = { items: DailyReminder[]; palette: PagePalette; onOpen: (key: DailyReminder['key']) => void };

export const DailyReminders = React.memo(function DailyReminders({ items, palette, onOpen }: Props) {
  if (items.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.title, { color: palette.text }]}>
        {HOMEPAGE.reminders.title}
      </Text>
      {items.map((item, index) => (
        <Pressable
          key={item.key}
          accessibilityHint="Opens the full reminder"
          accessibilityLabel={`${item.label}. ${item.text}. ${item.source}`}
          accessibilityRole="button"
          onPress={() => onOpen(item.key)}
          style={({ pressed }) => [
            styles.item,
            index > 0 && { borderTopWidth: 1, borderTopColor: palette.line },
            pressed && styles.pressed,
          ]}
        >
          {item.arabic && item.arabic.length <= LONGEST_ARABIC ? (
            <Text maxFontSizeMultiplier={1.3} style={[styles.arabic, { color: palette.text }]}>{item.arabic}</Text>
          ) : null}
          {item.text ? (
            <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.text, { color: palette.text }]}>{item.text}</Text>
          ) : null}
          <View style={styles.footer}>
            <View style={styles.footerWords}>
              <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.label, { color: palette.text }]}>{item.label}</Text>
              {item.source ? (
                <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.source, { color: palette.softText }]}>{item.source}</Text>
              ) : null}
            </View>
            <Text maxFontSizeMultiplier={1.3} style={[styles.urdu, { color: palette.accent }]}>{item.labelUrdu}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  section: { paddingHorizontal: HOMEPAGE.spacing.side, paddingTop: 20, paddingBottom: 24 },
  title: { ...font.bold, fontSize: 23, lineHeight: 29, letterSpacing: -0.3 },
  item: { paddingTop: 14, paddingBottom: 16 },
  arabic: { fontFamily: HOMEPAGE.text.arabic, fontSize: 26, lineHeight: 54, textAlign: 'right', writingDirection: 'rtl' },
  text: { ...font.regular, fontSize: 18, lineHeight: 27, marginTop: 6, marginBottom: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  footerWords: { flexShrink: 1 },
  label: { ...font.semi, fontSize: 14, lineHeight: 19 },
  source: { ...font.regular, fontSize: 13.5, lineHeight: 19 },
  urdu: { fontFamily: HOMEPAGE.text.urdu, fontSize: 17, lineHeight: 38, writingDirection: 'rtl' },
  pressed: { opacity: 0.6 },
});
