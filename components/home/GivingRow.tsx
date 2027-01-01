import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import HandHeart from 'lucide-react-native/dist/esm/icons/hand-heart';
import Repeat from 'lucide-react-native/dist/esm/icons/repeat';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font } from '@/components/home/homeText';
import { Lattice } from '@/components/home/Lattice';
import { PressScale } from '@/components/home/PressScale';

export type GivingChoice = { kind: 'amount'; amount: number } | { kind: 'other' } | { kind: 'monthly' };

const { donation, colours, spacing } = HOMEPAGE;
const panels = HOMEPAGE.topDesign === 'panels';
const ONE_OFF: { label: string; hint: string; choice: GivingChoice }[] = [
  ...donation.quickAmounts.map((amount) => ({
    label: `£${amount}`, hint: `Give £${amount} once to ${donation.title}`, choice: { kind: 'amount' as const, amount },
  })),
  { label: donation.otherLabel, hint: `Give another amount once to ${donation.title}`, choice: { kind: 'other' } },
];
const MAX_SCALE = 1.15;

type Props = {
  height: number;
  onChoose: (choice: GivingChoice) => void;
  /** Option A only: Jummah, set into the top of the same surface. */
  children?: React.ReactNode;
};

/**
 * Project Rebuild. Amounts given once sit together; the monthly gift stands apart in gold.
 * 'architectural' is one green surface with the masjid's metalwork behind it.
 * 'panels' is its own panel under a strip of that metalwork, with quiet green buttons.
 */
export const GivingRow = React.memo(function GivingRow({ height, onChoose, children }: Props) {
  const { width, fontScale } = useWindowDimensions();
  // The title and labels must fit a 320pt phone, and a 360pt one with large text.
  const narrow = width / Math.max(1, Math.min(fontScale, MAX_SCALE)) < 350;
  const limit = { maxFontSizeMultiplier: width < 350 ? 1 : MAX_SCALE, numberOfLines: 1 } as const;
  return (
    <View style={styles.surface}>
      {panels ? (
        <View style={styles.frieze}><Lattice color={colours.gold} id="frieze" opacity={0.5} size={22} /></View>
      ) : (
        <>
          <Lattice color={colours.goldLight} id="screen" opacity={0.085} size={92} />
          {/* Clears the pattern from behind the words, and lets it show towards the far side. */}
          <LinearGradient colors={[colours.giving, `${colours.giving}b3`, `${colours.giving}00`]} end={{ x: 1, y: 0.15 }} start={{ x: 0.1, y: 0.9 }} style={styles.clear} />
          <View style={styles.edge} />
        </>
      )}
      {children}
      <View style={[styles.area, { minHeight: height }]}>
        <View style={styles.heading}>
          <View style={panels && styles.ring}><HandHeart color={colours.gold} size={panels ? 19 : 23} strokeWidth={1.75} /></View>
          <Text {...limit} accessibilityRole="header" adjustsFontSizeToFit style={[styles.title, narrow && styles.titleNarrow]}>
            {donation.lead} {donation.title}
          </Text>
        </View>
        <View style={styles.row}>
          <View style={styles.once}>
            {ONE_OFF.map(({ label, hint, choice }, index) => (
              <PressScale
                key={label}
                accessibilityLabel={hint}
                onPress={() => onChoose(choice)}
                outerStyle={styles.grow}
                style={[styles.button, panels ? styles.quiet : [styles.outline, index > 0 && styles.joined, index === 0 && styles.first, index === ONE_OFF.length - 1 && styles.last]]}
              >
                <Text {...limit} adjustsFontSizeToFit style={[styles.label, { color: panels ? '#ffffff' : colours.goldLight }]}>{label}</Text>
              </PressScale>
            ))}
          </View>
          <PressScale
            accessibilityLabel={`Give to ${donation.title} every month`}
            onPress={() => onChoose({ kind: 'monthly' })}
            outerStyle={styles.monthlyArea}
            style={[styles.button, styles.monthly]}
          >
            <Repeat color={colours.goldText} size={15} strokeWidth={2.2} />
            <Text {...limit} style={styles.monthlyText}>{donation.monthlyLabel}</Text>
          </PressScale>
        </View>
      </View>
    </View>
  );
});

const RADIUS = panels ? 9 : 5;
const styles = StyleSheet.create({
  surface: { backgroundColor: colours.giving, overflow: 'hidden' },
  edge: { position: 'absolute', top: 0, left: 0, right: 0, height: 1.5, backgroundColor: '#e6c67f8c' },
  clear: { ...StyleSheet.absoluteFillObject, pointerEvents: 'none' },
  frieze: { height: 11, overflow: 'hidden', borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#e6c67f66' },
  area: { justifyContent: 'center', gap: 10, paddingTop: panels ? 9 : 11, paddingBottom: 13, paddingHorizontal: spacing.side },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  ring: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#e6c67f80' },
  title: { ...font.serif, flex: 1, color: '#ffffff', fontSize: panels ? 20.5 : 20, lineHeight: 26, includeFontPadding: false },
  titleNarrow: { fontSize: 18.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  once: { flex: 1.5, flexDirection: 'row', gap: panels ? 8 : 0 },
  grow: { flex: 1 },
  button: { height: 48, justifyContent: 'center', borderRadius: RADIUS },
  label: { ...font.bold, fontSize: 16, textAlign: 'center', includeFontPadding: false },
  quiet: { backgroundColor: '#ffffff17', borderWidth: 1, borderColor: '#f8f4e73d' },
  // One control with three parts, like the window panes.
  outline: { borderRadius: 0, borderWidth: 1, borderColor: '#e6c67f8c', backgroundColor: '#17413ab3' },
  joined: { borderLeftWidth: 0 },
  first: { borderTopLeftRadius: RADIUS, borderBottomLeftRadius: RADIUS },
  last: { borderTopRightRadius: RADIUS, borderBottomRightRadius: RADIUS },
  monthlyArea: { flex: 1 },
  monthly: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6, backgroundColor: '#dcbb74' },
  monthlyText: { ...font.bold, color: colours.goldText, fontSize: 15.5, minWidth: 66, includeFontPadding: false },
});
