import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DailyWirdSections } from '@/components/prayer/DailyWirdSections';
import { Colors, Night, Spacing } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { usePrayerTimes } from '@/hooks/usePrayerTimes';
import { getHijriDayNumber, getHijriMonthFromAnyFormat } from '@/services/hijriDateUtils';

export default function MyDailyWirdScreen() {
  const router = useRouter();
  const { darkMode } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { data } = usePrayerTimes();
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const intervalId = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(intervalId);
  }, []);

  const hijriDayNumber = data ? getHijriDayNumber(data.hijriDate) : '';
  const dayOfYear = Math.floor(
    (currentTime.getTime() - new Date(currentTime.getFullYear(), 0, 0).getTime()) / 86400000
  );
  const hijriDay = Number.parseInt(hijriDayNumber || '0', 10) || ((dayOfYear - 1) % 30) + 1;
  const hijriMonthName = data ? getHijriMonthFromAnyFormat(data.hijriDate) : '';

  return (
    <View style={[styles.screen, { paddingTop: insets.top }, darkMode && styles.screenNight]}>
      <ScreenHeader night={darkMode} onBack={() => router.back()} title="My Daily Wird" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <DailyWirdSections
          prayers={data?.prayers ?? []}
          nightMode={darkMode}
          currentTime={currentTime}
          hijriDay={hijriDay}
          hijriMonthName={hijriMonthName}
        />
        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  screenNight: {
    backgroundColor: Night.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
  },
  bottomSpace: {
    height: Spacing.lg,
  },
});
