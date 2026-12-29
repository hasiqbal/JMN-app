import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font, skyShadow } from '@/components/home/homeText';
import { PressScale } from '@/components/home/PressScale';

export type GivingChoice = { kind: 'amount'; amount: number } | { kind: 'other' } | { kind: 'monthly' };

const { donation, colours, spacing } = HOMEPAGE;
const BUTTONS: { label: string; hint: string; flex: number; choice: GivingChoice }[] = [
  ...donation.quickAmounts.map((amount) => ({
    label: `£${amount}`, hint: `Give £${amount} once`, flex: 1, choice: { kind: 'amount' as const, amount },
  })),
  { label: donation.otherLabel, hint: 'Give another amount', flex: 1.15, choice: { kind: 'other' } },
  { label: donation.monthlyLabel, hint: 'Give every month', flex: 1.35, choice: { kind: 'monthly' } },
];

export const GivingRow = React.memo(function GivingRow({ gap, onChoose }: { gap: number; onChoose: (choice: GivingChoice) => void }) {
  return (
    <View style={[styles.wrap, { paddingBottom: gap }]}>
      <View style={styles.words}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE} style={styles.title}>{donation.title}</Text>
        <Text maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE} numberOfLines={1} style={styles.message}>{donation.message}</Text>
      </View>
      <View style={styles.buttons}>
        {BUTTONS.map((button) => (
          <PressScale
            key={button.label}
            accessibilityLabel={button.hint}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => onChoose(button.choice)}
            outerStyle={{ flex: button.flex }}
            style={styles.button}
          >
            <Text maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE} numberOfLines={1} style={styles.label}>{button.label}</Text>
          </PressScale>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.side },
  words: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  title: { ...font.bold, ...skyShadow, color: '#ffffff', fontSize: 18.5, lineHeight: 25 },
  message: { ...font.semi, ...skyShadow, color: '#ffffff', fontSize: 15, lineHeight: 20, flexShrink: 1 },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 6 },
  button: {
    minHeight: donation.buttonHeight,
    borderRadius: donation.buttonRadius,
    backgroundColor: colours.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { ...font.bold, color: colours.goldText, fontSize: 17.5 },
});
