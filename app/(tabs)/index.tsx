import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Platform, RefreshControl, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CommunityUpdates } from '@/components/home/CommunityUpdates';
import { DailyReminders, type DailyReminder } from '@/components/home/DailyReminders';
import { DonationCheckout } from '@/components/home/DonationCheckout';
import { DonationSheet } from '@/components/home/DonationSheet';
import { GivingRow, type GivingChoice } from '@/components/home/GivingRow';
import { HeroStatus } from '@/components/home/HeroStatus';
import { HomeHeader } from '@/components/home/HomeHeader';
import { getHomeLayout } from '@/components/home/homeLayout';
import { MasjidBackdrop } from '@/components/home/MasjidBackdrop';
import { EXTRAS_TOMORROW_HEIGHT, hasPastExtra, NOTICE_HEIGHT, PrayerTable, SECOND_JAMAAT_HEIGHT } from '@/components/home/PrayerTable';
import { PrayerSheet, type PrayerDetails } from '@/components/home/PrayerSheet';
import { QuickLinks } from '@/components/home/QuickLinks';
import { RegularGiving } from '@/components/home/RegularGiving';
import { getReminderItems, ReminderReader, useViewInQuran } from '@/components/home/ReminderReader';
import { SponsorStrip } from '@/components/home/SponsorStrip';
import { TimetableBoard } from '@/components/home/TimetableBoard';
import { WirdBand } from '@/components/home/WirdBand';
import { getPagePalette, HOMEPAGE } from '@/constants/homepageConfig';
import { useAppActive } from '@/hooks/useAppActive';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useDailyReminders } from '@/hooks/useDailyReminders';
import { useDonationFlow } from '@/hooks/useDonationFlow';
import { useDonationReminder } from '@/hooks/useDonationReminder';
import { useHomePrayer } from '@/hooks/useHomePrayer';
import { useHomeWidgetSync } from '@/hooks/useHomeWidgetSync';
import { findJamaatChange, getNextRow } from '@/services/homePrayerView';
import { addLondonCalendarDays, getLondonDateParts } from '@/services/londonTime';
import { getJumuahInfo, getPrayerTimesFromTimetable } from '@/services/prayerService';
import { tick } from '@/services/touchFeedback';
import { fetchAnnouncements, type AnnouncementRow } from '@/services/contentService';

const { show, colours } = HOMEPAGE;
const design = HOMEPAGE.timetableDesign;
/** How far ahead the prayer sheet looks for a change of jamaat. */
const CHANGE_DAYS = 45;
const isLondonNight = (now: Date) => {
  const { hour } = getLondonDateParts(now);
  return hour < 7 || hour >= 19;
};
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * The homepage. Wording, colours, pictures and spacing are set in
 * constants/homepageConfig.ts; prayer times come from the masjid timetable.
 */
export default function HomeScreen() {
  const router = useRouter();
  const navigation = useNavigation<{ setParams: (params: Record<string, undefined>) => void }>();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const tabBarHeight = useBottomTabBarHeight();
  // The menu's height can arrive late, so the page's own measured height wins.
  const [measuredHeight, setMeasuredHeight] = React.useState<number | null>(null);
  const pageHeight = measuredHeight ?? height - tabBarHeight;
  const isFocused = useIsFocused();
  const appActive = useAppActive();
  const { darkMode } = useAppTheme();
  const palette = getPagePalette(darkMode);

  const { data, dateLine, error, now, refresh: refreshPrayerTimes, view } = useHomePrayer();
  useHomeWidgetSync(data);

  // ── Community updates ──
  const [updates, setUpdates] = useState<AnnouncementRow[]>([]);
  const [updatesLoading, setUpdatesLoading] = useState(true);
  const loadUpdates = useCallback(async () => {
    try {
      setUpdates(await fetchAnnouncements());
    } catch {
      // Keep what is on screen when the connection drops.
    } finally {
      setUpdatesLoading(false);
    }
  }, []);
  useEffect(() => { void loadUpdates(); }, [loadUpdates]);

  // ── Daily reminders ──
  const { dailySunnah, dailyQuran } = useDailyReminders();
  const [reading, setReading] = useState<DailyReminder['key'] | null>(null);
  const closeReading = useCallback(() => setReading(null), []);
  const reminders = useMemo(() => getReminderItems(dailyQuran, dailySunnah), [dailyQuran, dailySunnah]);

  const viewInQuran = useViewInQuran(dailyQuran);

  // ── Donations ──
  const donation = useDonationFlow();
  const { open: openDonationSheet, succeed, cancel, loadOptions } = donation;
  const chooseDonation = useCallback((choice: GivingChoice) => {
    if (choice.kind === 'monthly') openDonationSheet({ frequency: 'monthly' });
    else openDonationSheet({ pick: choice.kind === 'other' ? 'other' : choice.amount });
  }, [openDonationSheet]);
  const startMonthly = useCallback((amount: number | null) => {
    openDonationSheet({ frequency: 'monthly', pick: amount });
  }, [openDonationSheet]);

  const giveOther = useCallback(() => openDonationSheet({ pick: 'other' }), [openDonationSheet]);

  // Opened from the phone widget (openDonation=1), or returning from Stripe.
  const params = useLocalSearchParams<{ openDonation?: string; donationResult?: string }>();
  const openDonation = first(params.openDonation);
  const donationResult = first(params.donationResult);
  useEffect(() => {
    if (openDonation !== '1' && !donationResult) return;
    if (donationResult === 'success') void succeed();
    else if (donationResult === 'cancel') void cancel();
    else openDonationSheet();
    // Clear the link so that the same one works again next time. When the link is what
    // started the app, navigation is only ready once this first render has finished.
    setTimeout(() => navigation.setParams({ openDonation: undefined, donationResult: undefined }), 0);
  }, [cancel, donationResult, navigation, openDonation, openDonationSheet, succeed]);

  const [openKey, setOpenKey] = useState<string | null>(null);
  const showReminder = useCallback((variant: 'standard' | 'friday') => openDonationSheet({ variant }), [openDonationSheet]);
  useDonationReminder({
    ready: isFocused && !donation.isOpen && !reading && !openKey && !openDonation && !donationResult,
    jamaats: view?.jamaats ?? null,
    onShow: showReminder,
  });

  // ── A prayer's own sheet ──
  const openPrayer = useCallback((key: string) => { tick(); setOpenKey(key); }, []);
  const closePrayer = useCallback(() => setOpenKey(null), []);
  // Worked out from the live view, so an open sheet follows new times and a new day.
  const prayer = useMemo((): PrayerDetails | null => {
    const key = openKey;
    const row = key ? view?.today.rows.find((entry) => entry.key === key) : undefined;
    if (!key || !view || !row) return null;
    const next = getNextRow(view.today.rows);
    // Maghrib moves daily with the sunset, and Jummah has its own times, so neither is a "change".
    const today = new Date();
    const days = Array.from({ length: CHANGE_DAYS }, (_, i) => addLondonCalendarDays(today, i + 1))
      .map((date) => ({ date, prayers: getPrayerTimesFromTimetable(date)?.prayers ?? [] }));
    const change = key === 'Maghrib' || row.secondJamaat ? null : findJamaatChange(key, row.jamaat, days);
    const week = days.slice(0, 7).flatMap(({ date, prayers }) => {
      const entry = prayers.find((item) => item.name === key);
      const jumuah = key === 'Dhuhr' ? getJumuahInfo(date) : null;
      return entry ? [{
        day: date.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' }),
        begins: entry.time,
        jamaats: jumuah ? [jumuah.jamaat1, jumuah.jamaat2] : [entry.iqamah],
      }] : [];
    });
    return {
      week,
      row,
      tomorrow: view.tomorrow?.rows.find((entry) => entry.key === key),
      status: row.state === 'current' ? 'Current prayer' : next?.key === key ? `Next prayer${next.tomorrow ? ', tomorrow' : ''}` : '',
      change: change && {
        time: change.time,
        day: change.date.toLocaleDateString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'long' }),
      },
    };
  }, [openKey, view]);

  // ── Refreshing and scrolling ──
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshPrayerTimes(), loadUpdates(), loadOptions()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadOptions, loadUpdates, refreshPrayerTimes]);

  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: Platform.OS !== 'web' },
  ), [scrollY]);

  const extraRowHeight = (view?.notice ? NOTICE_HEIGHT : 0) + (view?.hasSecondJamaat ? SECOND_JAMAAT_HEIGHT : 0)
    + (view?.tomorrow && hasPastExtra(view.today.extras) ? EXTRAS_TOMORROW_HEIGHT : 0);
  const layout = useMemo(
    () => getHomeLayout({ width, height: pageHeight, topInset: insets.top, extraRowHeight, fontScale }),
    [extraRowHeight, fontScale, insets.top, pageHeight, width],
  );
  // If the times cannot be loaded, still show the masjid, by day or by night.
  const sky = view?.moment?.sky ?? (error ? (isLondonNight(now) ? 'isha' : 'dhuhr') : null);
  const openSettings = useCallback(() => router.push('/(tabs)/settings'), [router]);
  const openUpdates = useCallback(() => router.push('/(tabs)/events'), [router]);
  const openUpdate = useCallback((id: string) => {
    router.push({ pathname: '/(tabs)/events', params: { announcementId: id } });
  }, [router]);

  return (
    <View
      onLayout={({ nativeEvent }) => {
        // Zero while another tab is showing.
        if (nativeEvent.layout.height > 0) setMeasuredHeight(nativeEvent.layout.height);
      }}
      style={[styles.screen, { backgroundColor: palette.background }]}
    >
      {isFocused ? <StatusBar style="light" /> : null}
      <Animated.ScrollView
        onScroll={onScroll}
        refreshControl={(
          <RefreshControl
            onRefresh={onRefresh}
            progressViewOffset={insets.top}
            refreshing={refreshing}
            tintColor="#ffffff"
          />
        )}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {/* Seen only when the page is pulled down past its top. */}
        <View style={[styles.above, { backgroundColor: sky ? HOMEPAGE.skies[sky].above : colours.emerald }]} />
        <View style={styles.stage}>
          {sky ? <MasjidBackdrop layout={layout} moving={isFocused && appActive} sky={sky} /> : null}
          <View style={[styles.overSky, { height: layout.pictureHeight, paddingTop: insets.top }]}>
            <HomeHeader {...dateLine} height={layout.headerHeight} onOpenSettings={openSettings} />
            <HeroStatus error={error} layout={layout} moment={view?.moment ?? null} />
          </View>
          {show.donationButtons ? <GivingRow height={layout.givingHeight} onChoose={chooseDonation} /> : null}
          {design === 'classic' ? (
            <PrayerTable layout={layout} notice={view?.notice ?? null} today={view?.today ?? null} tomorrow={view?.tomorrow ?? null} />
          ) : (
            <TimetableBoard
              fontScale={fontScale}
              onOpenPrayer={openPrayer}
              openKey={openKey}
              panel={view?.panel ?? null}
              today={view?.today ?? null}
              tomorrow={view?.tomorrow ?? null}
              width={width}
            />
          )}
        </View>
        {show.sponsor ? <SponsorStrip /> : null}

        {show.quickLinks ? <QuickLinks palette={palette} /> : null}
        {show.communityUpdates ? (
          <CommunityUpdates items={updates} loading={updatesLoading} onOpen={openUpdate} onSeeAll={openUpdates} palette={palette} />
        ) : null}
        {show.wird ? <WirdBand palette={palette} /> : null}
        {show.regularGiving ? <RegularGiving onOther={giveOther} onStart={startMonthly} options={donation.options} /> : null}
        {show.reminders ? <DailyReminders items={reminders} onOpen={setReading} onViewInQuran={viewInQuran} palette={palette} /> : null}
      </Animated.ScrollView>

      {/* Keeps the phone's clock and battery readable once the page scrolls beneath them. */}
      <Animated.View
        style={[styles.statusBar, {
          height: insets.top,
          opacity: scrollY.interpolate({ inputRange: [8, 60], outputRange: [0, 1], extrapolate: 'clamp' }),
        }]}
      />

      <ReminderReader hadith={dailySunnah} nightMode={darkMode} onClose={closeReading} open={reading} verse={dailyQuran} />
      <PrayerSheet details={prayer} onClose={closePrayer} onReminders={() => { closePrayer(); openSettings(); }} />
      <DonationSheet {...donation.sheet} palette={palette} />
      <DonationCheckout {...donation.checkout} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  above: { position: 'absolute', top: -800, left: 0, right: 0, height: 800 },
  stage: { backgroundColor: colours.emerald, overflow: 'hidden' },
  overSky: { paddingHorizontal: HOMEPAGE.spacing.side },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colours.emerald, pointerEvents: 'none' },
});
