import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import HandHeart from 'lucide-react-native/dist/esm/icons/hand-heart';
import Repeat from 'lucide-react-native/dist/esm/icons/repeat';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font } from '@/components/home/homeText';
import { Lattice } from '@/components/home/Lattice';
import { PressScale } from '@/components/home/PressScale';

export type GivingChoice = { kind: 'amount'; amount: number } | { kind: 'other' } | { kind: 'monthly' };

const { donation, colours, spacing } = HOMEPAGE;
const design = HOMEPAGE.topDesign === 'mixed' ? 'compact' : HOMEPAGE.topDesign;
const ONE_OFF: { label: string; hint: string; choice: GivingChoice }[] = [
  ...donation.quickAmounts.map((amount) => ({
    label: `£${amount}`, hint: `Give £${amount} once to ${donation.title}`, choice: { kind: 'amount' as const, amount },
  })),
  { label: donation.otherLabel, hint: `Give another amount once to ${donation.title}`, choice: { kind: 'other' } },
];
const MAX_SCALE = 1.15;

type Props = { height: number; onChoose: (choice: GivingChoice) => void };

/**
 * Project Rebuild. Amounts given once sit together; the monthly gift stands apart in gold.
 * 'picture': rounded buttons, with the masjid's metalwork faintly behind.
 * 'centred': everything on the middle line, four equal buttons.
 * 'compact' and 'mixed': one joined bar.
 */
export const GivingRow = React.memo(function GivingRow({ height, onChoose }: Props) {
  const { width, fontScale } = useWindowDimensions();
  // The title and labels must fit a 320pt phone, and a 360pt one with large text.
  const narrow = width / Math.max(1, Math.min(fontScale, MAX_SCALE)) < 350;
  const limit = { maxFontSizeMultiplier: width < 350 ? 1 : MAX_SCALE, numberOfLines: 1 } as const;
  const centred = design === 'centred';
  return (
    <View style={styles.surface}>
      {design === 'picture' ? <Lattice color={colours.goldLight} id="screen" opacity={0.05} size={92} /> : null}
      <View style={[styles.area, { minHeight: height }]}>
        <View style={styles.heading}>
          {centred ? <View style={styles.rule} /> : <HandHeart color={colours.gold} size={design === 'compact' ? 19 : 23} strokeWidth={1.75} />}
          <Text {...limit} accessibilityRole="header" adjustsFontSizeToFit style={[styles.title, narrow && styles.titleNarrow]}>
            {donation.lead} {donation.title}
          </Text>
          {centred ? <View style={styles.rule} /> : null}
        </View>
        <View style={styles.row}>
          {ONE_OFF.map(({ label, hint, choice }) => (
            <PressScale
              key={label}
              accessibilityLabel={hint}
              onPress={() => onChoose(choice)}
              outerStyle={styles.grow}
              style={[styles.button, styles.once]}
            >
              <Text {...limit} adjustsFontSizeToFit style={styles.label}>{label}</Text>
            </PressScale>
          ))}
          <PressScale
            accessibilityLabel={`Give to ${donation.title} every month`}
            onPress={() => onChoose({ kind: 'monthly' })}
            outerStyle={styles.monthlyArea}
            style={[styles.button, styles.monthly]}
          >
            <Repeat color={colours.goldText} size={14} strokeWidth={2.2} />
            <Text {...limit} style={styles.monthlyText}>{donation.monthlyLabel}</Text>
          </PressScale>
        </View>
      </View>
    </View>
  );
});

const base = {
  button: { height: 48, justifyContent: 'center' },
  title: { ...font.serif, color: '#ffffff', fontSize: 20, lineHeight: 26, includeFontPadding: false },
  label: { ...font.bold, color: '#ffffff', fontSize: 16, textAlign: 'center', includeFontPadding: false },
} as const;
const look = {
  picture: {
    area: { gap: 11, paddingTop: 12, paddingBottom: 14 },
    row: { gap: 8 },
    button: { borderRadius: 24 },
    once: { borderWidth: 1, borderColor: '#e6c67f80', backgroundColor: colours.giving },
    title: { flex: 1 },
    titleNarrow: { fontSize: 18.5 },
    label: {},
  },
  centred: {
    area: { gap: 12, paddingTop: 13, paddingBottom: 15 },
    row: { gap: 8 },
    button: { borderRadius: 4 },
    once: { borderWidth: 1, borderColor: '#e6c67fb3' },
    title: { flexShrink: 1, minWidth: 236, textAlign: 'center' },
    titleNarrow: { fontSize: 18.5, minWidth: 220 },
    label: { color: colours.goldLight },
  },
  compact: {
    area: { gap: 7, paddingTop: 9, paddingBottom: 11 },
    row: { borderRadius: 10, overflow: 'hidden', backgroundColor: '#ffffff1a' },
    button: { borderRadius: 0 },
    once: { borderRightWidth: 1, borderRightColor: '#12352f' },
    title: { ...font.medium, flex: 1, fontSize: 15.5, lineHeight: 21 },
    titleNarrow: {},
    label: {},
  },
} as const;
const mine = look[design];
const styles = StyleSheet.create({
  surface: { backgroundColor: colours.giving, overflow: 'hidden' },
  area: { justifyContent: 'center', paddingHorizontal: spacing.side, ...mine.area },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  rule: { flex: 1, height: 1, backgroundColor: '#e6c67f59' },
  title: { ...base.title, ...mine.title },
  titleNarrow: mine.titleNarrow,
  row: { flexDirection: 'row', alignItems: 'center', ...mine.row },
  grow: { flex: 1 },
  button: { ...base.button, ...mine.button },
  once: mine.once,
  label: { ...base.label, ...mine.label },
  monthlyArea: { flex: 1.75 },
  monthly: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6, backgroundColor: '#dcbb74' },
  monthlyText: { ...font.bold, color: colours.goldText, fontSize: 15.5, minWidth: 66, includeFontPadding: false },
});
