import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font } from '@/components/home/homeText';
import { OptionStrip } from '@/components/home/OptionStrip';

export type GivingChoice = { kind: 'amount'; amount: number } | { kind: 'other' } | { kind: 'monthly' };

const { donation, colours, spacing } = HOMEPAGE;
const BUTTONS: { label: string; hint: string; flex: number; choice: GivingChoice }[] = [
  ...donation.quickAmounts.map((amount) => ({
    label: `£${amount}`, hint: `Give £${amount} once to ${donation.title}`, flex: 1, choice: { kind: 'amount' as const, amount },
  })),
  { label: donation.otherLabel, hint: `Give another amount to ${donation.title}`, flex: 1.15, choice: { kind: 'other' } },
  { label: donation.monthlyLabel, hint: `Give to ${donation.title} every month`, flex: 1.45, choice: { kind: 'monthly' } },
];

/** Set apart from the timetable by a deeper green, not by a box. */
export const GivingRow = React.memo(function GivingRow({ height, onChoose }: { height: number; onChoose: (choice: GivingChoice) => void }) {
  const options = React.useMemo(() => BUTTONS.map(({ choice, ...button }) => ({
    ...button, key: button.label, onPress: () => onChoose(choice),
  })), [onChoose]);
  return (
    <View style={[styles.row, { height }]}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE} style={styles.title}>
        {donation.title.replace(' ', '\n')}
      </Text>
      <OptionStrip options={options} style={styles.strip} />
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingHorizontal: spacing.side, backgroundColor: colours.giving },
  title: { ...font.regular, color: '#ffffff', fontSize: 17, lineHeight: 20, includeFontPadding: false },
  strip: { flex: 1 },
});
