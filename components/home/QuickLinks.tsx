import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';

type QuickLink = { label: string } & ({ route: string } | { url: string });

const LINKS: QuickLink[] = [
  { label: 'Events & News', route: '/(tabs)/events' },
  { label: 'How to Guides', route: '/(tabs)/howto?entry=home' },
  { label: 'Duas & Adhkar', route: '/(tabs)/duas' },
  { label: 'JMN Madrasah', url: 'https://form.jotform.com/242173841501348' },
  { label: 'Qaseedahs & Naats', route: '/(tabs)/qaseedah-naat' },
  { label: 'Settings', route: '/(tabs)/settings' },
];

/** A plain contents list in two columns. */
export const QuickLinks = React.memo(function QuickLinks({ palette }: { palette: PagePalette }) {
  const router = useRouter();
  return (
    <View style={styles.grid}>
      {LINKS.map((link, index) => (
        <Pressable
          key={link.label}
          accessibilityRole={'url' in link ? 'link' : 'button'}
          onPress={() => {
            if ('url' in link) void Linking.openURL(link.url).catch(() => {});
            else router.push(link.route as Href);
          }}
          style={({ pressed }) => [
            styles.cell,
            index > 1 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.cardLine },
            pressed && styles.pressed,
          ]}
        >
          <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.label, { color: palette.accent }]}>{link.label}</Text>
        </Pressable>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
    paddingHorizontal: HOMEPAGE.spacing.side, paddingVertical: 14,
  },
  cell: { width: '47%', minHeight: 52, justifyContent: 'center', paddingVertical: 8 },
  label: { ...font.serif, fontSize: 16.5, lineHeight: 23 },
  pressed: { opacity: 0.5 },
});
