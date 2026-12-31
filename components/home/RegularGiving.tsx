import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import { OptionStrip } from '@/components/home/OptionStrip';
import { PressScale } from '@/components/home/PressScale';
import { getOptionAmount } from '@/services/donationOptionView';
import type { AppDonationOption } from '@/services/donationService';

const { colours, regularGiving, spacing } = HOMEPAGE;

type Props = { options: AppDonationOption[]; onStart: (amount: number | null) => void };

/** Every monthly amount in one control. Nothing is charged until Stripe's own page is completed. */
export const RegularGiving = React.memo(function RegularGiving({ options, onStart }: Props) {
  const [picked, setPicked] = React.useState<number | null>(null);
  const available = React.useMemo(() => Array.from(new Set(options.filter((option) => option.frequency === 'monthly')
    .map(getOptionAmount).filter((amount): amount is number => amount !== null))).sort((a, b) => a - b), [options]);

  return (
    <View style={styles.section}>
      <View style={styles.picture}>
        <Image source={regularGiving.picture} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '20%' }} />
      </View>
      <View style={styles.body}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.title}>{regularGiving.title}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.tagline}>{regularGiving.tagline}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.message}>{regularGiving.message}</Text>
        {available.length > 0 ? (
          <>
            <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={styles.choose}>{regularGiving.choose}</Text>
            <OptionStrip
              options={available.map((amount) => ({
                key: String(amount),
                label: `£${amount}`,
                hint: `£${amount} a month`,
                selected: picked === amount,
                onPress: () => setPicked(picked === amount ? null : amount),
              }))}
              style={styles.strip}
            />
          </>
        ) : null}
        <PressScale onPress={() => onStart(picked)} style={styles.button}>
          <Text maxFontSizeMultiplier={1.3} style={styles.buttonText}>
            {picked ? `Give £${picked} every month` : regularGiving.buttonLabel}
          </Text>
        </PressScale>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  section: { backgroundColor: colours.giving },
  picture: { height: 210 },
  body: { paddingHorizontal: spacing.side, paddingTop: 20, paddingBottom: 26 },
  title: { ...font.serif, color: '#ffffff', fontSize: 25, lineHeight: 34 },
  tagline: { ...font.regular, color: colours.champagne, fontSize: 18.5, lineHeight: 26 },
  message: { ...font.regular, color: '#dfe8e3', fontSize: 17, lineHeight: 24, marginTop: 8 },
  choose: { ...font.bold, color: '#ffffff', fontSize: 16.5, lineHeight: 22, marginTop: 18 },
  strip: { marginTop: 9, height: 48 },
  button: { minHeight: 52, borderRadius: 8, backgroundColor: colours.gold, justifyContent: 'center', marginTop: 12 },
  buttonText: { ...font.bold, color: colours.goldText, fontSize: 18, textAlign: 'center' },
});
