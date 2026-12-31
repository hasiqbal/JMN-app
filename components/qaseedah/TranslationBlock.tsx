import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/ui/Text';

import { Colors } from '@/constants/theme';
import type { NightPaletteType } from './types';
import { addSoftWrapOpportunities } from './softWrap';

type Props = {
  text: string;
  scale: number;
  night: NightPaletteType | null;
  label?: string;
};

export function TranslationBlock({ text, scale, night, label = 'Meaning' }: Props) {
  const fontSize = Math.round(16 * scale);
  const lineHeight = Math.round(25 * scale);
  const wrappedText = React.useMemo(() => addSoftWrapOpportunities(text), [text]);
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, night && { color: night.textSub }]}>{label}</Text>
      <Text
        style={[
          styles.text,
          { fontSize, lineHeight },
          night && { color: night.text },
        ]}
      >
        {wrappedText}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    alignItems: 'stretch',
    gap: 4,
  },
  label: {
    fontSize: 14,
    lineHeight: 19,
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  text: {
    textAlign: 'center',
    color: Colors.textPrimary,
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    paddingHorizontal: 4,
    flexShrink: 1,
  },
});
