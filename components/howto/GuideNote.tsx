import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { Colors, Fonts, Night, Radius } from '@/constants/theme';
import type { GuideNoteVariant } from '@/howtoguides/types';
import { pickPalette } from './palette';
import { InlineArabicText } from './GuideBodyText';

type GuideLearningMode = 'default' | 'salah-pilot';

interface GuideNoteProps {
  variant: GuideNoteVariant;
  text: string;
  nightMode: boolean;
  learningMode?: GuideLearningMode;
}

const VARIANT_ICON: Record<GuideNoteVariant, keyof typeof MaterialIcons.glyphMap> = {
  note: 'sticky-note-2',
  tip: 'lightbulb-outline',
  important: 'priority-high',
  reminder: 'notifications-none',
  safety: 'shield',
  warning: 'warning-amber',
  hanafi: 'menu-book',
  fasting: 'no-food',
  key: 'star-outline',
};

const VARIANT_LABEL: Record<GuideNoteVariant, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  reminder: 'Reminder',
  safety: 'Safety',
  warning: 'Warning',
  hanafi: 'Hanafi note',
  fasting: 'Fasting note',
  key: 'Key reminder',
};

/** Three tones only: gold for points to remember, red for warnings, green for the rest. */
const GOLD_VARIANTS = new Set<GuideNoteVariant>(['tip', 'important', 'key', 'fasting']);

/**
 * Reusable note / fiqh-guidance callout.
 *
 * Visually separates practical instructions like "If reaching Hajar al-Aswad is unsafe…"
 * or fiqh rulings like "Hanafi note: walking behind is Sunnah" from recitation content.
 */
export function GuideNote({ variant, text, nightMode }: GuideNoteProps) {
  const P = pickPalette(nightMode);
  const warning = variant === 'warning';
  const gold = GOLD_VARIANTS.has(variant);
  const ink = nightMode
    ? warning ? '#dd9288' : gold ? Night.gold : Night.accent
    : warning ? Colors.error : gold ? Colors.goldInk : Colors.primary;
  const tint = nightMode ? Night.surfaceAlt : warning ? Colors.errorSoft : Colors.background;

  return (
    <View style={[styles.callout, { backgroundColor: tint, borderColor: P.border }]}>
      <MaterialIcons name={VARIANT_ICON[variant]} size={20} color={ink} style={styles.icon} />
      <View style={styles.contentWrap}>
        <Text style={[styles.label, { color: ink }]}>{VARIANT_LABEL[variant]}</Text>
        <InlineArabicText text={text} nightMode={nightMode} style={[styles.body, { color: P.text }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  callout: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: Radius.md, borderWidth: 1 },
  icon: { marginTop: 1 },
  contentWrap: { flex: 1, gap: 2 },
  label: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 22 },
  body: { fontSize: 15.5, lineHeight: 24 },
});

GuideNote.displayName = 'GuideNote';
