import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import HandHeart from 'lucide-react-native/dist/esm/icons/hand-heart';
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
  { label: donation.otherLabel, hint: `Give another amount once to ${donation.title}`, flex: 1, choice: { kind: 'other' } },
];
const roomy = HOMEPAGE.timetableDesign !== 'classic';
const limit = { maxFontSizeMultiplier: 1.15, numberOfLines: 1 } as const;

/** One-off amounts share one quiet control. Monthly giving stands apart in solid gold. */
export const GivingRow = React.memo(function GivingRow({ height, onChoose }: { height: number; onChoose: (choice: GivingChoice) => void }) {
  const options = React.useMemo(() => ONE_OFF.map(({ choice, ...button }) => ({
    ...button, key: button.label, onPress: () => onChoose(choice),
  })), [onChoose]);
  return (
    <View style={[styles.area, { minHeight: height }]}>
      <View style={styles.heading}>
        <HandHeart color={colours.gold} size={22} strokeWidth={1.75} />
        <Text {...limit} accessibilityRole="header" adjustsFontSizeToFit style={styles.title}>
          {donation.lead} {donation.title}
        </Text>
      </View>
      <View style={styles.row}>
        <OptionStrip options={options} separate={roomy} style={styles.strip} />
        {roomy ? <View style={styles.divider} /> : null}
        <PressScale
          accessibilityLabel={`Give to ${donation.title} every month`}
          onPress={() => onChoose({ kind: 'monthly' })}
          outerStyle={styles.monthlyArea}
          style={styles.monthly}
        >
          <Text {...limit} style={styles.monthlyText}>{donation.monthlyLabel}</Text>
        </PressScale>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  area: { justifyContent: 'center', gap: roomy ? 11 : 6, paddingVertical: roomy ? 14 : 0, paddingHorizontal: spacing.side, backgroundColor: colours.giving },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  title: { ...font.serif, flex: 1, color: '#ffffff', fontSize: roomy ? 20 : 17.5, lineHeight: 25, includeFontPadding: false },
  row: { flexDirection: 'row', alignItems: 'center' },
  // Four equal widths, with a gap before the one that repeats.
  strip: { flex: 3 },
  monthlyArea: { flex: 1.08, marginLeft: 8 },
  divider: { width: 1, height: 28, marginLeft: 10, marginRight: 2, backgroundColor: '#ffffff33' },
  monthly: {
    justifyContent: 'center',
    height: roomy ? 48 : donation.controlHeight, borderRadius: roomy ? 6 : 8, backgroundColor: colours.gold,
  },
  monthlyText: { ...font.bold, color: colours.goldText, fontSize: 15.5, textAlign: 'center', includeFontPadding: false },
});
