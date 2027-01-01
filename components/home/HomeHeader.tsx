import React from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Settings from 'lucide-react-native/dist/esm/icons/settings';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { FIXED_AREA_MAX_SCALE, font, skyShadow } from '@/components/home/homeText';

type Props = { height: number; gregorian: string; hijri: string; onOpenSettings: () => void };

export const HomeHeader = React.memo(function HomeHeader({ height, gregorian, hijri, onOpenSettings }: Props) {
  const narrow = useWindowDimensions().width < 350;
  return (
    <View style={[styles.row, { height }]}>
      <Image source={HOMEPAGE.emblem} style={styles.emblem} contentFit="contain" tintColor="#ffffff" />
      <View style={styles.text}>
        <Text accessibilityRole="header" adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={narrow ? 1 : FIXED_AREA_MAX_SCALE} numberOfLines={1} style={[styles.name, narrow && styles.nameNarrow]}>
          Jami&apos; Masjid Noorani
        </Text>
        <Text
          accessibilityLabel={`${gregorian}. ${hijri}`}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={narrow ? 1 : FIXED_AREA_MAX_SCALE}
          minimumFontScale={0.8}
          numberOfLines={1}
          style={styles.date}
        >
          {gregorian}
          {hijri ? <Text style={styles.dot}>{'\u00a0• '}</Text> : null}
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
  row: { flexDirection: 'row', alignItems: 'center', paddingBottom: 4 },
  emblem: { width: 35, height: 44 },
  text: { flex: 1, marginLeft: 9, minWidth: 0 },
  name: { ...font.serif, ...skyShadow, color: '#ffffff', fontSize: 19, lineHeight: 25 },
  nameNarrow: { fontSize: 17.5 },
  date: { ...font.medium, ...skyShadow, color: '#ffffff', fontSize: 13.5, lineHeight: 19 },
  dot: { color: '#ffffffb0', fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }) },
  settings: { width: 48, height: 48, marginRight: -10, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  pressed: { backgroundColor: '#ffffff26' },
});
