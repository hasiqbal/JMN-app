import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Circle from 'lucide-react-native/dist/esm/icons/circle';
import CircleCheck from 'lucide-react-native/dist/esm/icons/circle-check';
import Play from 'lucide-react-native/dist/esm/icons/play';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Switch } from '@/components/ui/Switch';
import { Text } from '@/components/ui/Text';
import { useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors, Fonts, Night, Radius, Typography } from '@/constants/theme';
import { useAppTheme } from '@/hooks/useAppTheme';
import {
  ADHAAN_OPTIONS,
  ADHAAN_SELECTION_STORAGE_KEY,
  ADHAAN_VIBRATION_ENABLED_STORAGE_KEY,
  BACKGROUND_PRAYER_NOTIFICATION_MODE_STORAGE_KEY,
  DEFAULT_IQAMAH_EXACT_SOUND_ENABLED,
  DEFAULT_PRAYER_AUDIO_MUTED,
  DEFAULT_ADHAAN_OPTION_ID,
  DEFAULT_ADHAAN_VIBRATION_ENABLED,
  DEFAULT_BACKGROUND_PRAYER_NOTIFICATION_MODE,
  IQAMAH_EXACT_SOUND_ENABLED_STORAGE_KEY,
  PRAYER_AUDIO_MUTED_STORAGE_KEY,
  PRAYER_AUDIO_NOTIFICATION_CATEGORY_ID,
  PRAYER_NOTIFICATION_SCOPE,
  getAdhaanOptionById,
  getPrayerStartChannelId,
  type BackgroundPrayerNotificationMode,
} from '@/constants/prayerNotifications';
import { previewAdhaanOption } from '@/hooks/usePrayerAdhaanPlayer';
import { requestPrayerNotificationRefresh } from '@/services/prayerNotificationRefreshBus';
import { syncPushTokenWithBackend, YOUTUBE_LIVE_NOTIFY_KEY } from '@/services/pushRegistrationService';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { quietUntil, type ReminderFrequencyChoice, type ReminderRecord } from '@/services/donationReminderRules';
import { getDonationReminder, setDonationReminderChoice } from '@/services/donationReminderService';
import { useInAppBanner } from '@/template';

type ExpoNotificationsModule = typeof import('expo-notifications');

let notificationsModulePromise: Promise<ExpoNotificationsModule | null> | null = null;

async function getNotificationsModule(): Promise<ExpoNotificationsModule | null> {
  if (Platform.OS === 'web') return null;
  if (!notificationsModulePromise) {
    notificationsModulePromise = import('expo-notifications')
      .then((mod) => mod)
      .catch(() => null);
  }
  return notificationsModulePromise;
}

const LIVE_NOTIFICATION_CHANNEL_ID = 'jmn-live-v3';
const LIVE_NOTIFY_KEY = 'jmn_radio_notify';
const PRAYER_TEST_LEAD_MS = 10 * 1000;
const ADHAAN_DEBUG_TAG = '[ADHAAN_DEBUG]';

function logAdhaanDebug(stage: string, payload: Record<string, unknown> = {}): void {
  const event = {
    ts: new Date().toISOString(),
    stage,
    ...payload,
  };

  try {
    console.log(`${ADHAAN_DEBUG_TAG} ${JSON.stringify(event)}`);
  } catch {
    console.log(ADHAAN_DEBUG_TAG, stage);
  }
}

const REMINDER_CHOICES: { value: ReminderFrequencyChoice; label: string }[] = [
  { value: 'weekly', label: 'Weekly and Fridays' },
  { value: 'fridays', label: 'Fridays only' },
  { value: 'monthly', label: 'Monthly' },
];

type SwitchRowProps = {
  label: string;
  hint: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  night: boolean;
};

function SwitchRow({ label, hint, value, onValueChange, disabled = false, night }: SwitchRowProps) {
  return (
    <View style={[styles.row, night && styles.rowNight]}>
      <View style={styles.fill}>
        <Text style={[styles.label, night && styles.textNight]}>{label}</Text>
        <Text style={[styles.hint, night && styles.hintNight]}>{hint}</Text>
      </View>
      <Switch accessibilityLabel={label} disabled={disabled} night={night} onValueChange={onValueChange} value={value} />
    </View>
  );
}

function Section({ title, night, children }: { title: string; night: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.heading, night && styles.textNight]}>{title}</Text>
      <View style={[styles.card, night && styles.cardNight]}>{children}</View>
    </View>
  );
}

/** One choice in a list where only one can be on. */
function Choice({ label, selected, onPress, night, children }: { label: string; selected: boolean; onPress: () => void; night: boolean; children?: React.ReactNode }) {
  const Icon = selected ? CircleCheck : Circle;
  return (
    <View style={[styles.choice, night && styles.rowNight]}>
      <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={({ pressed }) => [styles.pick, pressed && styles.pressed]}>
        <Icon color={selected ? (night ? Night.accent : Colors.primary) : night ? Night.textMuted : Colors.textSubtle} size={23} strokeWidth={1.75} />
        <Text style={[styles.label, styles.fill, night && styles.textNight]}>{label}</Text>
      </Pressable>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { darkMode, setDarkMode } = useAppTheme();
  const { showBanner } = useInAppBanner();

  const [liveNotifyEnabled, setLiveNotifyEnabled] = useState(false);
  const [youtubeLiveNotifyEnabled, setYoutubeLiveNotifyEnabled] = useState(false);
  const [selectedAdhaanOptionId, setSelectedAdhaanOptionId] = useState<typeof DEFAULT_ADHAAN_OPTION_ID>(DEFAULT_ADHAAN_OPTION_ID);
  const [prayerAudioMuted, setPrayerAudioMuted] = useState(DEFAULT_PRAYER_AUDIO_MUTED);
  const [adhaanVibrationEnabled, setAdhaanVibrationEnabled] = useState(DEFAULT_ADHAAN_VIBRATION_ENABLED);
  const [iqamahExactSoundEnabled, setIqamahExactSoundEnabled] = useState(DEFAULT_IQAMAH_EXACT_SOUND_ENABLED);
  const [backgroundPrayerNotificationMode, setBackgroundPrayerNotificationMode] = useState<BackgroundPrayerNotificationMode>(
    DEFAULT_BACKGROUND_PRAYER_NOTIFICATION_MODE,
  );

  const [donationReminder, setDonationReminder] = useState<ReminderRecord | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    void getDonationReminder().then((record) => { if (active) setDonationReminder(record); });
    return () => { active = false; };
  }, []));
  const changeDonationReminder = useCallback((choice: Partial<Pick<ReminderRecord, 'enabled' | 'frequency'>>) => {
    setDonationReminder((current) => (current ? { ...current, ...choice } : current));
    void setDonationReminderChoice(choice);
  }, []);
  const donationQuietUntil = donationReminder ? quietUntil(donationReminder, HOMEPAGE.popupTiming.quietDaysAfterDonation) : null;

  useEffect(() => {
    let cancelled = false;

    const loadSettings = async () => {
      const [
        liveRaw,
        youtubeLiveRaw,
        adhaanOptionRaw,
        prayerAudioMutedRaw,
        adhaanVibrationEnabledRaw,
        iqamahExactSoundRaw,
        backgroundPrayerNotificationModeRaw,
      ] = await Promise.all([
        AsyncStorage.getItem(LIVE_NOTIFY_KEY).catch(() => null),
        AsyncStorage.getItem(YOUTUBE_LIVE_NOTIFY_KEY).catch(() => null),
        AsyncStorage.getItem(ADHAAN_SELECTION_STORAGE_KEY).catch(() => null),
        AsyncStorage.getItem(PRAYER_AUDIO_MUTED_STORAGE_KEY).catch(() => null),
        AsyncStorage.getItem(ADHAAN_VIBRATION_ENABLED_STORAGE_KEY).catch(() => null),
        AsyncStorage.getItem(IQAMAH_EXACT_SOUND_ENABLED_STORAGE_KEY).catch(() => null),
        AsyncStorage.getItem(BACKGROUND_PRAYER_NOTIFICATION_MODE_STORAGE_KEY).catch(() => null),
      ]);

      if (cancelled) return;

      setLiveNotifyEnabled(liveRaw === 'true');
      setYoutubeLiveNotifyEnabled(youtubeLiveRaw === 'true');
      setSelectedAdhaanOptionId(getAdhaanOptionById(adhaanOptionRaw).id);
      setPrayerAudioMuted(prayerAudioMutedRaw == null ? DEFAULT_PRAYER_AUDIO_MUTED : prayerAudioMutedRaw === 'true');
      setAdhaanVibrationEnabled(adhaanVibrationEnabledRaw == null ? DEFAULT_ADHAAN_VIBRATION_ENABLED : adhaanVibrationEnabledRaw === 'true');
      setIqamahExactSoundEnabled(iqamahExactSoundRaw == null ? DEFAULT_IQAMAH_EXACT_SOUND_ENABLED : iqamahExactSoundRaw === 'true');
      setBackgroundPrayerNotificationMode(
        backgroundPrayerNotificationModeRaw === 'vibration-only'
          ? 'vibration-only'
          : DEFAULT_BACKGROUND_PRAYER_NOTIFICATION_MODE,
      );
    };

    void loadSettings();

    return () => {
      cancelled = true;
    };
  }, []);

  const ensureLiveNotificationPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === 'web') return false;

    const Notifications = await getNotificationsModule();
    if (!Notifications) return false;

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;

    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') return false;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(LIVE_NOTIFICATION_CHANNEL_ID, {
        name: 'JMN Live Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: true,
        vibrationPattern: [0, 250, 150, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        sound: 'default',
      }).catch(() => {});
    }

    return true;
  }, []);

  const onToggleLiveNotify = useCallback(
    async (value: boolean) => {
      if (!value) {
        setLiveNotifyEnabled(false);
        await AsyncStorage.setItem(LIVE_NOTIFY_KEY, 'false').catch(() => {});
        return;
      }

      const allowed = await ensureLiveNotificationPermission();
      setLiveNotifyEnabled(allowed);
      await AsyncStorage.setItem(LIVE_NOTIFY_KEY, String(allowed)).catch(() => {});
    },
    [ensureLiveNotificationPermission],
  );

  const onToggleYouTubeLiveNotify = useCallback(
    async (value: boolean) => {
      const Notifications = await getNotificationsModule();
      if (!Notifications) {
        setYoutubeLiveNotifyEnabled(false);
        await AsyncStorage.setItem(YOUTUBE_LIVE_NOTIFY_KEY, 'false').catch(() => {});
        return;
      }

      if (!value) {
        setYoutubeLiveNotifyEnabled(false);
        const wrote = await AsyncStorage.setItem(YOUTUBE_LIVE_NOTIFY_KEY, 'false')
          .then(() => true)
          .catch(() => false);

        if (!wrote) {
          setYoutubeLiveNotifyEnabled(true);
          return;
        }

        const result = await syncPushTokenWithBackend(Notifications, { youtubeLiveEnabled: false }).catch(() => {
          return { synced: false, reason: 'exception' } as const;
        });

        if (!result.synced && result.reason !== 'throttled' && result.reason !== 'permission-not-granted') {
          showBanner(
            'Saved on this phone',
            'We could not reach the masjid server. The app will try again shortly.',
            7000,
            'warning',
          );
        }
        return;
      }

      const allowed = await ensureLiveNotificationPermission();
      setYoutubeLiveNotifyEnabled(allowed);
      const wrote = await AsyncStorage.setItem(YOUTUBE_LIVE_NOTIFY_KEY, String(allowed))
        .then(() => true)
        .catch(() => false);

      if (!wrote) {
        setYoutubeLiveNotifyEnabled(false);
        return;
      }

      if (!allowed) {
        return;
      }

      const result = await syncPushTokenWithBackend(Notifications, { youtubeLiveEnabled: true }).catch(() => {
        return { synced: false, reason: 'exception' } as const;
      });

      if (!result.synced && result.reason !== 'throttled') {
        showBanner(
          'Saved on this phone',
          'We could not reach the masjid server. The app will try again shortly.',
          7000,
          'warning',
        );
      }
    },
    [ensureLiveNotificationPermission, showBanner],
  );

  const onSelectAdhaanOption = useCallback(async (optionId: typeof DEFAULT_ADHAAN_OPTION_ID) => {
    const next = getAdhaanOptionById(optionId);
    setSelectedAdhaanOptionId(next.id);
    await AsyncStorage.setItem(ADHAAN_SELECTION_STORAGE_KEY, next.id).catch(() => {});
    showBanner('Adhaan selected', `${next.label} selected for prayer-start notifications.`, 4500);
  }, [showBanner]);

  const onPreviewAdhaanOption = useCallback(async (optionId: typeof DEFAULT_ADHAAN_OPTION_ID) => {
    if (prayerAudioMuted) {
      showBanner('Prayer audio is muted', 'Disable vibration-only mode to preview adhaan.', 5000, 'warning');
      return;
    }
    const ok = await previewAdhaanOption(optionId);
    if (!ok) {
      showBanner('Preview unavailable', 'Could not play adhaan preview on this device right now.', 7000, 'warning');
    }
  }, [prayerAudioMuted, showBanner]);

  const onTogglePrayerAudioMuted = useCallback(async (value: boolean) => {
    setPrayerAudioMuted(value);
    await AsyncStorage.setItem(PRAYER_AUDIO_MUTED_STORAGE_KEY, String(value)).catch(() => {});
    requestPrayerNotificationRefresh();
    if (value) {
      showBanner('Prayer audio muted', 'All adhaan and iqamah sounds are off (foreground and background).', 6000);
      return;
    }
    showBanner('Prayer audio unmuted', 'Adhaan and iqamah sounds are enabled again (based on your background mode).', 5000);
  }, [showBanner]);

  const onToggleAdhaanVibration = useCallback(async (value: boolean) => {
    setAdhaanVibrationEnabled(value);
    await AsyncStorage.setItem(ADHAAN_VIBRATION_ENABLED_STORAGE_KEY, String(value)).catch(() => {});
    requestPrayerNotificationRefresh();
    showBanner(
      value ? 'Adhaan vibration enabled' : 'Adhaan vibration disabled',
      value ? 'Adhaan notifications will now vibrate.' : 'Adhaan notifications will stay silent on vibration.',
      5500,
    );
  }, [showBanner]);

  const onToggleIqamahExactSoundEnabled = useCallback(async (value: boolean) => {
    setIqamahExactSoundEnabled(value);
    await AsyncStorage.setItem(IQAMAH_EXACT_SOUND_ENABLED_STORAGE_KEY, String(value)).catch(() => {});
    requestPrayerNotificationRefresh();
    if (value) {
      showBanner('Exact iqamah sound enabled', 'Iqamah sound will play at exact iqamah time.', 5000);
      return;
    }
    showBanner('Exact iqamah set to vibration', 'At exact iqamah time, notification will vibrate only.', 6000);
  }, [showBanner]);

  const onSelectBackgroundPrayerNotificationMode = useCallback(async (nextMode: BackgroundPrayerNotificationMode) => {
    setBackgroundPrayerNotificationMode(nextMode);
    await AsyncStorage.setItem(BACKGROUND_PRAYER_NOTIFICATION_MODE_STORAGE_KEY, nextMode).catch(() => {});
    requestPrayerNotificationRefresh();

    if (nextMode === 'vibration-only') {
      showBanner('Background mode set', 'Prayer notifications in background will vibrate only.', 5500);
      return;
    }

    showBanner('Background mode set', 'Prayer notifications in background will use sound + vibration.', 5500);
  }, [showBanner]);

  const runBackgroundAdhaanTest = useCallback(async () => {
    const Notifications = await getNotificationsModule();
    if (!Notifications) {
      logAdhaanDebug('test-abort-notifications-module-missing');
      showBanner('Adhaan test unavailable', 'Notifications module is unavailable on this runtime.', 7000, 'warning');
      return;
    }

    const allowed = await ensureLiveNotificationPermission();
    if (!allowed) {
      logAdhaanDebug('test-abort-permission-denied');
      showBanner('Permission required', 'Enable notifications first to run adhaan background test.', 7000, 'warning');
      return;
    }

    const selectedAdhaanOption = getAdhaanOptionById(selectedAdhaanOptionId);
    const backgroundSilent = backgroundPrayerNotificationMode === 'vibration-only';
    const prayerStartSilent = prayerAudioMuted || backgroundSilent;
    const prayerStartChannelId = getPrayerStartChannelId(selectedAdhaanOption.id, prayerStartSilent);

    logAdhaanDebug('test-start', {
      selectedAdhaanOptionId: selectedAdhaanOption.id,
      selectedSoundFile: selectedAdhaanOption.soundFile,
      prayerAudioMuted,
      backgroundPrayerNotificationMode,
      prayerStartChannelId,
    });

    if (Platform.OS === 'android') {
      const channelsBefore = await Notifications.getNotificationChannelsAsync().catch(() => []);
      logAdhaanDebug('android-channels-before-cleanup', {
        channels: channelsBefore
          .filter((channel) => channel.id.includes('jmn-prayer-start-adhaan'))
          .map((channel) => ({ id: channel.id, sound: channel.sound ?? null, name: channel.name })),
      });

      // Always delete the audio variant before re-creating it so any stale
      // sound binding on the channel is discarded. Android caches the sound
      // chosen at first creation and never updates it later, so a fresh
      // delete + create is the only reliable way to guarantee the selected
      // adhaan plays for the test.
      if (!prayerStartSilent) {
        await Notifications.deleteNotificationChannelAsync(prayerStartChannelId).catch(() => {});
      }

      await Notifications.setNotificationChannelAsync(prayerStartChannelId, {
        name: prayerStartSilent
          ? `Prayer Start Adhaan ${selectedAdhaanOption.id} (Vibration Only)`
          : `Prayer Start Adhaan ${selectedAdhaanOption.id}`,
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: adhaanVibrationEnabled,
        vibrationPattern: [0, 220, 140, 220],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        sound: prayerStartSilent ? null : selectedAdhaanOption.soundFile,
      }).catch(() => {});

      const channelsAfter = await Notifications.getNotificationChannelsAsync().catch(() => []);
      logAdhaanDebug('android-channels-after-setup', {
        channels: channelsAfter
          .filter((channel) => channel.id.includes('jmn-prayer-start-adhaan'))
          .map((channel) => ({ id: channel.id, sound: channel.sound ?? null, name: channel.name })),
      });
    }

    const fireAt = new Date(Date.now() + PRAYER_TEST_LEAD_MS);
    const testRunId = `manual-adhaan-test-${Date.now()}`;
    const trigger = Platform.OS === 'android'
      ? ({ type: 'date', date: fireAt, channelId: prayerStartChannelId } as unknown as import('expo-notifications').NotificationTriggerInput)
      : (fireAt as unknown as import('expo-notifications').NotificationTriggerInput);

    const scheduled = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Adhaan test (10s)',
        body: prayerStartSilent
          ? 'Background test for vibration-only prayer-start notification.'
          : 'Background test for prayer-start adhaan sound.',
        sound: prayerStartSilent ? false : selectedAdhaanOption.soundFile,
        categoryIdentifier: PRAYER_AUDIO_NOTIFICATION_CATEGORY_ID,
        data: {
          scope: PRAYER_NOTIFICATION_SCOPE,
          type: 'prayer-start',
          prayerName: 'Test',
          route: '/prayer',
          testRunId,
          expectedChannelId: prayerStartChannelId,
          expectedSoundFile: prayerStartSilent ? null : selectedAdhaanOption.soundFile,
        },
      },
      trigger,
    }).catch(() => null);

    if (!scheduled) {
      logAdhaanDebug('test-schedule-failed', {
        selectedAdhaanOptionId: selectedAdhaanOption.id,
        selectedSoundFile: selectedAdhaanOption.soundFile,
        prayerStartChannelId,
      });
      showBanner('Adhaan test failed', 'Could not schedule background adhaan test notification.', 7000, 'warning');
      return;
    }

    logAdhaanDebug('test-scheduled', {
      notificationId: scheduled,
      fireAtIso: fireAt.toISOString(),
      selectedAdhaanOptionId: selectedAdhaanOption.id,
      selectedSoundFile: selectedAdhaanOption.soundFile,
      prayerAudioMuted,
      backgroundPrayerNotificationMode,
      prayerStartChannelId,
      contentSound: prayerStartSilent ? false : selectedAdhaanOption.soundFile,
      testRunId,
    });

    showBanner('Adhaan test scheduled', 'Notification will fire in ~10 seconds. Lock the phone now to test background adhaan.', 9000);
  }, [
    adhaanVibrationEnabled,
    backgroundPrayerNotificationMode,
    ensureLiveNotificationPermission,
    prayerAudioMuted,
    selectedAdhaanOptionId,
    showBanner,
  ]);

  const night = darkMode;
  return (
    <View style={[styles.screen, night && styles.screenNight, { paddingTop: insets.top }]}>
      <ScreenHeader title="Settings" night={night} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
        <Section title="Appearance" night={night}>
          <SwitchRow label="Night mode" hint="Dark colours that are easier on the eyes at night." night={night} value={darkMode} onValueChange={setDarkMode} />
        </Section>

        <Section title="Adhaan sound" night={night}>
          <View accessibilityRole="radiogroup">
            {ADHAAN_OPTIONS.map((option) => (
              <Choice key={option.id} label={option.label} night={night} onPress={() => { void onSelectAdhaanOption(option.id); }} selected={option.id === selectedAdhaanOptionId}>
                <Pressable
                  accessibilityLabel={`Listen to ${option.label}`}
                  accessibilityRole="button"
                  onPress={() => { void onPreviewAdhaanOption(option.id); }}
                  style={({ pressed }) => [styles.listen, night && styles.listenNight, pressed && styles.pressed]}
                >
                  <Play color={night ? Night.accent : Colors.forest} size={17} strokeWidth={1.9} />
                  <Text style={[styles.listenText, night && styles.accentNight]}>Listen</Text>
                </Pressable>
              </Choice>
            ))}
          </View>
        </Section>

        <Section title="Prayer notifications" night={night}>
          <SwitchRow label="Mute adhaan and iqamah sounds" hint="Silences them everywhere, even when the app is open." night={night} value={prayerAudioMuted} onValueChange={onTogglePrayerAudioMuted} />
          <SwitchRow label="Vibrate with the adhaan" hint="Turn off for adhaan sound without vibration." night={night} value={adhaanVibrationEnabled} onValueChange={onToggleAdhaanVibration} />
          <SwitchRow label="Sound at iqamah time" hint="When off, your phone only vibrates at iqamah." night={night} value={iqamahExactSoundEnabled} onValueChange={onToggleIqamahExactSoundEnabled} disabled={prayerAudioMuted} />
          <Text style={[styles.label, styles.question, night && styles.textNight]}>When the app is closed</Text>
          <View accessibilityRole="radiogroup">
            <Choice label="Sound and vibration" night={night} onPress={() => { void onSelectBackgroundPrayerNotificationMode('sound'); }} selected={backgroundPrayerNotificationMode === 'sound'} />
            <Choice label="Vibration only" night={night} onPress={() => { void onSelectBackgroundPrayerNotificationMode('vibration-only'); }} selected={backgroundPrayerNotificationMode === 'vibration-only'} />
          </View>
        </Section>

        <Section title="Live from the masjid" night={night}>
          <SwitchRow label="JMN Radio goes live" hint="Get a notification when the radio starts." night={night} value={liveNotifyEnabled} onValueChange={onToggleLiveNotify} />
          <SwitchRow label="YouTube goes live" hint="Get a notification when a live stream starts." night={night} value={youtubeLiveNotifyEnabled} onValueChange={onToggleYouTubeLiveNotify} />
        </Section>

        {HOMEPAGE.popupTiming.enabled && donationReminder ? (
          <Section title="Donations" night={night}>
            <SwitchRow
              label="Donation reminders"
              hint="A short reminder to support the masjid when you open the app. Never close to Jamaat."
              night={night}
              onValueChange={(enabled) => changeDonationReminder({ enabled })}
              value={donationReminder.enabled}
            />
            {donationReminder.enabled ? (
              <>
                <Text style={[styles.label, styles.question, night && styles.textNight]}>How often</Text>
                <View accessibilityRole="radiogroup">
                  {REMINDER_CHOICES.map((choice) => (
                    <Choice key={choice.value} label={choice.label} night={night} onPress={() => changeDonationReminder({ frequency: choice.value })} selected={donationReminder.frequency === choice.value} />
                  ))}
                </View>
                {donationQuietUntil && donationQuietUntil > new Date() ? (
                  <Text style={[styles.hint, styles.quiet, night && styles.hintNight]}>
                    Paused until {donationQuietUntil.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} after your donation. JazakAllahu Khayran.
                  </Text>
                ) : null}
              </>
            ) : null}
          </Section>
        ) : null}

        {__DEV__ ? (
          <Pressable accessibilityRole="button" onPress={() => { void runBackgroundAdhaanTest(); }} style={[styles.test, night && styles.cardNight]}>
            <Text style={[styles.hint, night && styles.hintNight]}>Test the adhaan in 10 seconds (test builds only)</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  screen: { flex: 1, backgroundColor: Colors.background },
  screenNight: { backgroundColor: Night.bg },
  content: { gap: 24, paddingHorizontal: 16, paddingTop: 18 },
  textNight: { color: Night.text },
  hintNight: { color: Night.textSub },
  accentNight: { color: Night.accent },
  section: { gap: 10 },
  heading: { ...Typography.titleLarge, color: Colors.forest },
  // The hairline above the first row is tucked under the card's edge.
  card: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, overflow: 'hidden' },
  cardNight: { backgroundColor: Night.surfaceAlt, borderColor: Night.borderStrong },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderTopColor: Colors.border, marginTop: -1 },
  rowNight: { borderTopColor: Night.borderStrong },
  label: { fontFamily: Fonts.medium, color: Colors.textPrimary, fontSize: 16.5, lineHeight: 23 },
  hint: { color: Colors.textSecondary, fontSize: 14.5, lineHeight: 20 },
  quiet: { paddingHorizontal: 16, paddingBottom: 14 },
  question: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  choice: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 12, borderTopWidth: 1, borderTopColor: Colors.border, marginTop: -1 },
  pick: { flex: 1, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16 },
  listen: { minHeight: 44, width: 104, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: '#ffffff' },
  listenNight: { backgroundColor: Night.surface, borderColor: Night.borderStrong },
  listenText: { fontFamily: Fonts.semibold, color: Colors.forest, fontSize: 15, lineHeight: 20 },
  test: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border },
});
