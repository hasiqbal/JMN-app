import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { LucideIcon } from 'lucide-react-native';
import CalendarDays from 'lucide-react-native/dist/esm/icons/calendar-days';
import GraduationCap from 'lucide-react-native/dist/esm/icons/graduation-cap';
import ListChecks from 'lucide-react-native/dist/esm/icons/list-checks';
import MicVocal from 'lucide-react-native/dist/esm/icons/mic-vocal';
import MoonStar from 'lucide-react-native/dist/esm/icons/moon-star';
import Settings from 'lucide-react-native/dist/esm/icons/settings';
import { HOMEPAGE, type PagePalette } from '@/constants/homepageConfig';
import { font } from '@/components/home/homeText';

type QuickLink = { label: string; Icon: LucideIcon } & ({ route: string } | { url: string });

/** The line breaks are chosen, so no word is ever split. */
const LINKS: QuickLink[] = [
  { label: 'Events\n& News', Icon: CalendarDays, route: '/(tabs)/events' },
  { label: 'How to\nGuides', Icon: ListChecks, route: '/(tabs)/howto?entry=home' },
  { label: 'Duas\n& Adhkar', Icon: MoonStar, route: '/(tabs)/duas' },
  { label: 'JMN\nMadrasah', Icon: GraduationCap, url: 'https://form.jotform.com/242173841501348' },
  { label: 'Qaseedahs\n& Naats', Icon: MicVocal, route: '/(tabs)/qaseedah-naat' },
  { label: 'Settings', Icon: Settings, route: '/(tabs)/settings' },
];
const COLUMNS = 3;

/** Two rows of three, separated by fine lines rather than boxes. */
export const QuickLinks = React.memo(function QuickLinks({ palette }: { palette: PagePalette }) {
  const router = useRouter();
  return (
    <View style={styles.grid}>
      {[0, COLUMNS].map((start) => (
        <View key={start} style={[styles.row, start > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.cardLine }]}>
          {LINKS.slice(start, start + COLUMNS).map(({ label, Icon, ...link }, index) => (
            <Pressable
              key={label}
              accessibilityLabel={label.replace('\n', ' ')}
              accessibilityRole={'url' in link ? 'link' : 'button'}
              onPress={() => {
                if ('url' in link) void Linking.openURL(link.url).catch(() => {});
                else router.push(link.route as Href);
              }}
              style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
            >
              {index > 0 ? <View style={[styles.divider, { backgroundColor: palette.cardLine }]} /> : null}
              <Icon color={palette.accent} size={25} strokeWidth={1.5} />
              <Text maxFontSizeMultiplier={1.2} style={[styles.label, { color: palette.text }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: { paddingHorizontal: HOMEPAGE.spacing.side - 6, paddingVertical: 8 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, minHeight: 104, alignItems: 'center', paddingTop: 17, paddingBottom: 14, gap: 8 },
  divider: { position: 'absolute', left: 0, top: 20, bottom: 20, width: StyleSheet.hairlineWidth },
  label: { ...font.regular, alignSelf: 'stretch', textAlign: 'center', fontSize: 16.5, lineHeight: 20 },
  pressed: { opacity: 0.5 },
});
