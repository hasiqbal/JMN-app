import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import { PressScale } from '@/components/home/PressScale';
import { getOptionAmount } from '@/services/donationOptionView';
import type { AppDonationOption } from '@/services/donationService';

const { colours, regularGiving, spacing } = HOMEPAGE;
const joinAmounts = (amounts: number[]) => amounts.map((amount) => `£${amount}`).join(', ').replace(/, ([^,]+)$/, ' and $1');

type Props = { options: AppDonationOption[]; onStart: (amount: number | null) => void };

/** Stripe collects monthly, never weekly, so the weekly figure is only shown as a comparison. */
export const RegularGiving = React.memo(function RegularGiving({ options, onStart }: Props) {
  const [picked, setPicked] = React.useState<number | null>(null);
  const available = React.useMemo(() => Array.from(new Set(options.filter((option) => option.frequency === 'monthly')
    .map(getOptionAmount).filter((amount): amount is number => amount !== null))).sort((a, b) => a - b), [options]);
  const featured = regularGiving.amounts.filter((amount) => available.includes(amount));
  const others = available.filter((amount) => !featured.includes(amount as (typeof featured)[number]));

  return (
    <View style={styles.section}>
      <View style={styles.picture}>
        <Image source={regularGiving.picture} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '20%' }} />
        <LinearGradient colors={[`${colours.emeraldDeep}00`, `${colours.emeraldDeep}99`, colours.emeraldDeep]} style={styles.fade} />
      </View>
      <View style={styles.body}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.title}>{regularGiving.title}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.tagline}>{regularGiving.tagline}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.message}>{regularGiving.message}</Text>
        {featured.length > 0 ? (
          <View accessibilityRole="radiogroup" style={styles.cards}>
            {featured.map((amount) => {
              const selected = picked === amount;
              const dark = selected && { color: colours.goldText };
              const weekly = `£${((amount * 12) / 52).toFixed(2)}`;
              return (
                <PressScale
                  key={amount}
                  accessibilityLabel={`£${amount} a month, about ${weekly} a week`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  onPress={() => setPicked(selected ? null : amount)}
                  outerStyle={styles.cardOuter}
                  style={[styles.card, selected && styles.cardSelected]}
                >
                  <Text maxFontSizeMultiplier={1.2} style={[styles.amount, dark]}>£{amount}</Text>
                  <Text maxFontSizeMultiplier={1.2} style={[styles.month, dark]}>a month</Text>
                  <Text maxFontSizeMultiplier={1.2} style={[styles.week, dark]}>{`about ${weekly}\na week`}</Text>
                </PressScale>
              );
            })}
          </View>
        ) : null}
        <PressScale onPress={() => onStart(picked)} style={styles.button}>
          <Text maxFontSizeMultiplier={1.3} style={styles.buttonText}>{regularGiving.buttonLabel}</Text>
        </PressScale>
        {others.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={() => onStart(null)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
            <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.moreText}>See {joinAmounts(others)} a month</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: { backgroundColor: colours.emeraldDeep },
  picture: { height: 216 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%' },
  body: { paddingHorizontal: spacing.side, paddingBottom: 14, marginTop: -14 },
  title: { ...font.bold, color: colours.goldLight, fontSize: 30, lineHeight: 35, letterSpacing: -0.6 },
  tagline: { ...font.semi, color: '#ffffff', fontSize: 19, lineHeight: 26, marginTop: 3 },
  message: { ...font.regular, color: '#d3e4db', fontSize: 16, lineHeight: 23, marginTop: 9 },
  cards: { flexDirection: 'row', gap: 9, marginTop: 17 },
  cardOuter: { flex: 1 },
  card: { borderWidth: 1.5, borderColor: '#dcb86880', borderRadius: 9, paddingTop: 13, paddingBottom: 12, alignItems: 'center' },
  cardSelected: { backgroundColor: colours.goldLight, borderColor: colours.goldLight },
  amount: { ...font.bold, color: '#ffffff', fontSize: 27, lineHeight: 30 },
  month: { ...font.regular, color: '#ffffff', fontSize: 15, lineHeight: 20 },
  week: { ...font.regular, color: '#d3e4db', fontSize: 14, lineHeight: 18, marginTop: 8, textAlign: 'center' },
  button: { minHeight: 56, borderRadius: 9, backgroundColor: colours.gold, alignItems: 'center', justifyContent: 'center', marginTop: 15 },
  buttonText: { ...font.bold, color: colours.goldText, fontSize: 19 },
  more: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  moreText: { ...font.semi, color: colours.goldLight, fontSize: 16 },
  pressed: { opacity: 0.6 },
});
