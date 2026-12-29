import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font } from '@/components/home/homeText';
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

export const GivingRow = React.memo(function GivingRow({ gap, padding, onChoose }: { gap: number; padding: number; onChoose: (choice: GivingChoice) => void }) {
  return (
    <View style={[styles.panel, { marginBottom: gap, paddingTop: padding - 2, paddingBottom: padding }]}>
      <View style={styles.pattern}>
        <Image source={HOMEPAGE.lattice} style={styles.lattice} contentFit="cover" contentPosition="right" tintColor={colours.goldLight} />
        <LinearGradient
          colors={[colours.panel, `${colours.panel}00`]}
          end={{ x: 1, y: 0 }}
          start={{ x: 0, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <LinearGradient colors={['#00000000', '#00000059']} style={styles.shade} />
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
  panel: {
    marginHorizontal: spacing.side - 10,
    paddingHorizontal: 11,
    backgroundColor: colours.panel,
    borderWidth: 1,
    borderColor: colours.panelBorder,
    borderRadius: donation.panelRadius,
    overflow: 'hidden',
  },
  shade: { ...StyleSheet.absoluteFillObject, pointerEvents: 'none' },
  pattern: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '75%', pointerEvents: 'none' },
  lattice: { ...StyleSheet.absoluteFillObject, opacity: donation.patternOpacity },
  words: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  title: { ...font.bold, color: colours.goldLight, fontSize: 18.5, lineHeight: 25 },
  message: { ...font.semi, color: '#ffffff', fontSize: 15, lineHeight: 20, flexShrink: 1 },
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
