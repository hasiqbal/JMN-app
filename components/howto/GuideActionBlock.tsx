import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Fonts } from '@/constants/theme';
import { GuideType, pickPalette } from './palette';
import { InlineArabicText } from './GuideBodyText';

type GuideLearningMode = 'default' | 'salah-pilot';

interface GuideActionBlockProps {
  /** Optional short label such as "Action", "Do this", "Next". */
  label?: string;
  /** The instruction text (what to do, not what to say). */
  text: string;
  nightMode: boolean;
  learningMode?: GuideLearningMode;
}

/**
 * Reusable action-instruction block. Use for pure "what to do" content that is not recitation
 * and not a highlighted fiqh note — e.g. "Make intention in the heart", "Face the Ka'bah".
 *
 * Styled as a quiet bordered card so it's visually distinct from RecitationBlock and GuideNote
 * but doesn't compete with them.
 */
export function GuideActionBlock({ label, text, nightMode }: GuideActionBlockProps) {
  const P = pickPalette(nightMode);
  return (
    <View style={[styles.block, { borderLeftColor: P.accent }]}>
      {label ? <Text style={[styles.label, { color: P.accent }]}>{label}</Text> : null}
      <InlineArabicText text={text} nightMode={nightMode} style={[styles.text, { color: P.text }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 2, paddingLeft: 12, paddingVertical: 2, borderLeftWidth: 3 },
  label: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 22 },
  text: { fontSize: GuideType.bodySize, lineHeight: GuideType.bodyLineHeight },
});

GuideActionBlock.displayName = 'GuideActionBlock';
