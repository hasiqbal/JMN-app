import React from 'react';
import { Linking, Pressable, StyleSheet, Text, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font } from '@/components/home/homeText';

/** Always a soft, light stone, in dark mode too, so the sponsor's own colours stay true. */
export const SponsorStrip = React.memo(function SponsorStrip() {
  const { sponsor } = HOMEPAGE;
  const logoWidth = useWindowDimensions().width < 350 ? sponsor.logoWidth * 0.9 : sponsor.logoWidth;
  const url: string = sponsor.url;
  return (
    <Pressable
      accessibilityLabel={`${sponsor.label} ${sponsor.name}`}
      accessibilityRole={url ? 'link' : 'image'}
      disabled={!url}
      onPress={() => { void Linking.openURL(url).catch(() => {}); }}
      style={({ pressed }) => [styles.strip, pressed && styles.pressed]}
    >
      <Text maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE} numberOfLines={1} style={styles.label}>{sponsor.label}</Text>
      <Image
        source={sponsor.logo}
        style={{ width: logoWidth, height: logoWidth / sponsor.logoShape }}
        contentFit="contain"
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  strip: {
    minHeight: HOMEPAGE.sponsor.stripHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: '#a57c284d',
    backgroundColor: '#e3ddca',
  },
  pressed: { backgroundColor: '#d8d1bb' },
  label: { ...font.regular, color: '#435048', fontSize: 13, minWidth: 146, textAlign: 'right' },
});
