import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import { OptionStrip } from '@/components/home/OptionStrip';
import { PressScale } from '@/components/home/PressScale';
import { getOptionAmount } from '@/services/donationOptionView';
import type { AppDonationOption } from '@/services/donationService';

const { colours, regularGiving, spacing } = HOMEPAGE;
const weekly = (amount: number) => `£${((amount * 12) / 52).toFixed(2)}`;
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
      </View>
      <View style={styles.body}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.title}>{regularGiving.title}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.tagline}>{regularGiving.tagline}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.message}>
          {picked ? `£${picked} a month is about ${weekly(picked)} a week.` : regularGiving.message}
        </Text>
        {featured.length > 0 ? (
          <OptionStrip
            options={featured.map((amount) => ({
              key: String(amount),
              label: `£${amount} a month`,
              hint: `£${amount} a month, about ${weekly(amount)} a week`,
              selected: picked === amount,
              onPress: () => setPicked(picked === amount ? null : amount),
            }))}
            style={styles.strip}
          />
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
  section: { backgroundColor: colours.giving },
  picture: { height: 230 },
  body: { paddingHorizontal: spacing.side, paddingTop: 22, paddingBottom: 14 },
  title: { ...font.regular, color: '#ffffff', fontSize: 28, lineHeight: 34 },
  tagline: { ...font.regular, color: colours.champagne, fontSize: 19, lineHeight: 26 },
  message: { ...font.regular, color: '#dfe8e3', fontSize: 17, lineHeight: 24, marginTop: 10 },
  strip: { marginTop: 14 },
  button: { minHeight: 50, borderRadius: 8, borderWidth: 1, borderColor: '#ffffff66', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  buttonText: { ...font.bold, color: '#ffffff', fontSize: 18 },
  more: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  moreText: { ...font.regular, color: colours.champagne, fontSize: 17 },
  pressed: { opacity: 0.6 },
});
