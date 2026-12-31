import React from 'react';
import { StyleSheet } from 'react-native';
import { Text } from '@/components/ui/Text';

import { Colors } from '@/constants/theme';
import type { NightPaletteType } from './types';
import { addSoftWrapOpportunities } from './softWrap';

type Props = {
  text: string;
  scale: number;
  night: NightPaletteType | null;
};

export function TransliterationBlock({ text, scale, night }: Props) {
  const fontSize = Math.round(15 * scale);
  const lineHeight = Math.round(24 * scale);
  const wrappedText = React.useMemo(() => addSoftWrapOpportunities(text), [text]);
  return (
    <Text
      style={[
        styles.text,
        { fontSize, lineHeight },
        night && { color: night.textSub },
      ]}
    >
      {wrappedText}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontWeight: '400',
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'stretch',
    paddingHorizontal: 4,
    flexShrink: 1,
  },
});
