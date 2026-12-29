import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Settings from 'lucide-react-native/dist/esm/icons/settings';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font, skyShadow } from '@/components/home/homeText';

type Props = { height: number; gregorian: string; hijri: string; onOpenSettings: () => void };

export const HomeHeader = React.memo(function HomeHeader({ height, gregorian, hijri, onOpenSettings }: Props) {
  return (
    <View style={[styles.row, { height }]}>
      <Image source={HOMEPAGE.emblem} style={styles.emblem} contentFit="contain" tintColor="#ffffff" />
      <View style={styles.text}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE} numberOfLines={1} style={styles.name}>
          Jami&apos; Masjid Noorani
        </Text>
        <Text
          accessibilityLabel={`${gregorian}. ${hijri}`}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={FIXED_AREA_MAX_SCALE}
          minimumFontScale={0.8}
          numberOfLines={1}
          style={styles.date}
        >
          {gregorian}
          {hijri ? <Text style={styles.dot}>{'\u00a0\u00a0•\u00a0 '}</Text> : null}
          {hijri}
        </Text>
      </View>
      <Pressable
        accessibilityLabel="Settings"
        accessibilityRole="button"
        onPress={onOpenSettings}
        style={({ pressed }) => [styles.settings, pressed && styles.pressed]}
      >
        <Settings color="#ffffff" size={22} strokeWidth={1.75} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: HOMEPAGE.spacing.side },
  emblem: { width: 31, height: 39 },
  text: { flex: 1, marginLeft: 11, minWidth: 0 },
  name: { ...font.semi, ...skyShadow, color: '#ffffff', fontSize: 17, lineHeight: 21 },
  date: { ...font.regular, ...skyShadow, color: '#ffffff', fontSize: 13.5, lineHeight: 18 },
  dot: { color: '#ffffffb0', fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }) },
  settings: { width: 48, height: 48, marginRight: -10, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  pressed: { backgroundColor: '#ffffff26' },
});
