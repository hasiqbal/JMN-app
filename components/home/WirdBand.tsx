import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import { TasbihIcon } from '@/components/home/TasbihIcon';

export const WirdBand = React.memo(function WirdBand({ palette }: { palette: PagePalette }) {
  const router = useRouter();
  const { title, message } = HOMEPAGE.wird;
  return (
    <Pressable
      accessibilityLabel={`${title}. ${message}`}
      accessibilityRole="button"
      onPress={() => router.push('/(tabs)/my-daily-wird')}
      style={({ pressed }) => [styles.row, { backgroundColor: palette.band }, pressed && styles.pressed]}
    >
      <TasbihIcon color={palette.accent} size={34} />
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.title, { color: palette.text }]}>{title}</Text>
        <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.message, { color: palette.softText }]}>{message}</Text>
      </View>
      <ChevronRight color={palette.softText} size={22} strokeWidth={1.6} />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    paddingHorizontal: HOMEPAGE.spacing.side, paddingVertical: 18,
  },
  words: { flex: 1 },
  title: { ...font.serif, fontSize: 20, lineHeight: 28 },
  message: { ...font.regular, fontSize: 17, lineHeight: 23, marginTop: 1 },
  pressed: { opacity: 0.5 },
});
