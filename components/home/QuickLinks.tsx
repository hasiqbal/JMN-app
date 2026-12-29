import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import BookHeart from 'lucide-react-native/dist/esm/icons/book-heart';
import CalendarDays from 'lucide-react-native/dist/esm/icons/calendar-days';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap';
import ListChecks from 'lucide-react-native/dist/esm/icons/list-checks';
import MicVocal from 'lucide-react-native/dist/esm/icons/mic-vocal';
import Settings from 'lucide-react-native/dist/esm/icons/settings';
import type { PagePalette } from '@/constants/homepageConfig';
import { font, PAGE_MAX_SCALE } from '@/components/home/homeText';
import { PressScale } from '@/components/home/PressScale';

type QuickLink = { label: string; Icon: LucideIcon } & ({ route: string } | { url: string });

const LINKS: QuickLink[] = [
  { label: 'Events & News', Icon: CalendarDays, route: '/(tabs)/events' },
  { label: 'How to Guides', Icon: ListChecks, route: '/(tabs)/howto?entry=home' },
  { label: 'Duas & Adhkar', Icon: BookHeart, route: '/(tabs)/duas' },
  { label: 'JMN Madrasah', Icon: GraduationCap, url: 'https://form.jotform.com/242173841501348' },
  { label: 'Qaseedahs & Naats', Icon: MicVocal, route: '/(tabs)/qaseedah-naat' },
  { label: 'Settings', Icon: Settings, route: '/(tabs)/settings' },
];

export const QuickLinks = React.memo(function QuickLinks({ palette }: { palette: PagePalette }) {
  const router = useRouter();
  return (
    <View style={styles.grid}>
      {LINKS.map((link) => (
        <PressScale
          key={link.label}
          accessibilityLabel={link.label}
          accessibilityRole={'url' in link ? 'link' : 'button'}
          onPress={() => {
            if ('url' in link) void Linking.openURL(link.url).catch(() => {});
            else router.push(link.route as Href);
          }}
          outerStyle={styles.cell}
          style={styles.inner}
        >
          <link.Icon color={palette.accent} size={25} strokeWidth={1.6} />
          <Text maxFontSizeMultiplier={PAGE_MAX_SCALE} style={[styles.label, { color: palette.text }]}>{link.label}</Text>
        </PressScale>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, paddingTop: 18, paddingBottom: 10 },
  cell: { width: '33.333%' },
  inner: { minHeight: 88, alignItems: 'center', gap: 9, paddingHorizontal: 4, paddingVertical: 10 },
  label: { ...font.semi, fontSize: 14.5, lineHeight: 19, textAlign: 'center' },
});
