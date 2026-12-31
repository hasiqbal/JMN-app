import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import HandHeart from 'lucide-react-native/dist/esm/icons/hand-heart';
import Repeat from 'lucide-react-native/dist/esm/icons/repeat';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font } from '@/components/home/homeText';
import { OptionStrip } from '@/components/home/OptionStrip';
import { PressScale } from '@/components/home/PressScale';

export type GivingChoice = { kind: 'amount'; amount: number } | { kind: 'other' } | { kind: 'monthly' };

const { donation, colours, spacing } = HOMEPAGE;
const ONE_OFF: { label: string; hint: string; flex: number; choice: GivingChoice }[] = [
  ...donation.quickAmounts.map((amount) => ({
    label: `£${amount}`, hint: `Give £${amount} once to ${donation.title}`, flex: 1, choice: { kind: 'amount' as const, amount },
  })),
  { label: donation.otherLabel, hint: `Give another amount once to ${donation.title}`, flex: 1.25, choice: { kind: 'other' } },
];
const limit = { maxFontSizeMultiplier: 1.15, numberOfLines: 1 } as const;

/** One-off amounts share one quiet control. Monthly giving stands apart in solid gold. */
export const GivingRow = React.memo(function GivingRow({ height, onChoose }: { height: number; onChoose: (choice: GivingChoice) => void }) {
  const options = React.useMemo(() => ONE_OFF.map(({ choice, ...button }) => ({
    ...button, key: button.label, onPress: () => onChoose(choice),
  })), [onChoose]);
  return (
    <View style={[styles.area, { minHeight: height }]}>
      <View style={styles.heading}>
        <HandHeart color={colours.gold} size={20} strokeWidth={1.6} />
        <Text {...limit} accessibilityRole="header" adjustsFontSizeToFit style={styles.title}>
          {donation.lead} {donation.title}
        </Text>
      </View>
      <View style={styles.row}>
        <Text {...limit} style={styles.once}>{donation.onceLabel}</Text>
        <OptionStrip options={options} style={styles.strip} />
        <PressScale
          accessibilityLabel={`Give to ${donation.title} every month`}
          onPress={() => onChoose({ kind: 'monthly' })}
          outerStyle={styles.monthlyArea}
          style={styles.monthly}
        >
          <Repeat color={colours.goldText} size={15} strokeWidth={2} />
          <Text {...limit} style={styles.monthlyText}>{donation.monthlyLabel}</Text>
        </PressScale>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  area: { justifyContent: 'center', gap: 5, paddingHorizontal: spacing.side, backgroundColor: colours.giving },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  title: { ...font.serif, flex: 1, color: '#ffffff', fontSize: 16.5, lineHeight: 23, includeFontPadding: false },
  row: { flexDirection: 'row', alignItems: 'center' },
  once: { ...font.regular, minWidth: 48, color: colours.champagne, fontSize: 15.5, includeFontPadding: false },
  strip: { flex: 1 },
  monthlyArea: { flex: 0.66, marginLeft: 10 },
  monthly: {
    flexDirection: 'row', alignItems: 'center', paddingLeft: 9, paddingRight: 4,
    height: donation.controlHeight, borderRadius: 8, backgroundColor: colours.gold,
  },
  monthlyText: { ...font.bold, color: colours.goldText, flex: 1, fontSize: 16, textAlign: 'center', includeFontPadding: false },
});
