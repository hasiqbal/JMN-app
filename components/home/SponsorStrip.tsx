import React from 'react';
import { Linking, Pressable, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font } from '@/components/home/homeText';

/** Always white, in dark mode too, so the sponsor's own colours stay true. */
export const SponsorStrip = React.memo(function SponsorStrip() {
  const { sponsor } = HOMEPAGE;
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
        style={{ width: sponsor.logoWidth, height: sponsor.logoWidth / sponsor.logoShape }}
        contentFit="contain"
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  strip: {
    minHeight: HOMEPAGE.timetableDesign === 'classic' ? HOMEPAGE.sponsor.stripHeight : 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
    backgroundColor: '#ffffff',
  },
  pressed: { backgroundColor: '#f1f1ee' },
  label: { ...font.regular, color: '#4d5a52', fontSize: 14, minWidth: 146, textAlign: 'right' },
});
