import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';

export const WirdBand = React.memo(function WirdBand({ palette }: { palette: PagePalette }) {
  const router = useRouter();
  const { title, message } = HOMEPAGE.wird;
  return (
    <Pressable
      accessibilityLabel={`${title}. ${message}`}
      accessibilityRole="button"
      onPress={() => router.push('/(tabs)/my-daily-wird')}
      style={({ pressed }) => [styles.row, { borderTopColor: palette.cardLine }, pressed && styles.pressed]}
    >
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
    flexDirection: 'row', alignItems: 'center', marginHorizontal: HOMEPAGE.spacing.side,
    paddingTop: 20, paddingBottom: 24, borderTopWidth: StyleSheet.hairlineWidth,
  },
  words: { flex: 1 },
  title: { ...font.regular, fontSize: 24, lineHeight: 30 },
  message: { ...font.regular, fontSize: 17, lineHeight: 23, marginTop: 1 },
  pressed: { opacity: 0.5 },
});
