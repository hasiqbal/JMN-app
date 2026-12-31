import React from 'react';
import { Stack } from 'expo-router';
import { LogBox, Platform } from 'react-native';
import Constants from 'expo-constants';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { SystemBars } from '@/components/ui/SystemBars';
import { AlertProvider, InAppBannerProvider } from '@/template';
import { runInitialTranslationWarmup } from '@/services/translationWarmupService';
import { prewarmQaseedahAndHowToCaches } from '@/services/contentService';
import { runInitialHadrWarmup } from '@/services/hadrWarmupService';
import { runInitialHijriCalendarWarmup } from '@/services/hijriCalendarWarmupService';
import { runInitialQuranPageWarmup } from '@/services/quranPageCacheService';
import { NightModeProvider } from '@/contexts/NightModeContext';
import { AppThemeProvider } from '@/contexts/AppThemeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ADHAAN_VIBRATION_ENABLED_STORAGE_KEY,
  DEFAULT_ADHAAN_VIBRATION_ENABLED,
  PRAYER_NOTIFICATION_SCOPE,
} from '@/constants/prayerNotifications';

LogBox.ignoreLogs([
  'props.pointerEvents is deprecated. Use style.pointerEvents',
  '"shadow*" style props are deprecated. Use "boxShadow".',
  '"textShadow*" style props are deprecated. Use "textShadow".',
  'Cannot pipe to a closed or destroyed stream',
]);

// Text drawn before its font has loaded is measured with the wrong letters, so its ends can be cut off.
void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded, fontsFailed] = useFonts({
    IndopakNastaleeq: require('@/assets/fonts/IndopakNastaleeq.ttf'),
    UrduNastaliq: require('@/assets/fonts/UrduNastaliq.ttf'),
    UrduNastaliqBold: require('@/assets/fonts/UrduNastaliqBold.ttf'),
    'Inter-Regular': require('@/assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('@/assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('@/assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('@/assets/fonts/Inter-Bold.ttf'),
    'SourceSerif4-Medium': require('@/assets/fonts/SourceSerif4-Medium.ttf'),
    'SourceSerif4-SemiBold': require('@/assets/fonts/SourceSerif4-SemiBold.ttf'),
  });
  const ready = fontsLoaded || !!fontsFailed;
  React.useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  React.useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    const html = document.documentElement;
    const body = document.body;

    html.setAttribute('translate', 'no');
    html.classList.add('notranslate');

    if (body) {
      body.setAttribute('translate', 'no');
      body.classList.add('notranslate');
    }

    let meta = document.querySelector('meta[name="google"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'google');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'notranslate');
  }, []);

  React.useEffect(() => {
    void runInitialTranslationWarmup();
    void prewarmQaseedahAndHowToCaches();
    void runInitialHadrWarmup();
    void runInitialHijriCalendarWarmup();
    void runInitialQuranPageWarmup('auto');
  }, []);

  React.useEffect(() => {
    if (Platform.OS === 'web' || Constants.appOwnership === 'expo') return;

    let cancelled = false;

    const configureNotificationHandler = async () => {
      try {
        const notifications = await import('expo-notifications');
        if (cancelled) return;

        notifications.setNotificationHandler({
          handleNotification: async (notification) => {
            const data = notification.request.content.data as Record<string, unknown> | undefined;
            const scope = typeof data?.scope === 'string' ? data.scope : '';
            const type = typeof data?.type === 'string' ? data.type : '';
            const suppressForegroundSound = scope === PRAYER_NOTIFICATION_SCOPE
              && (
                type === 'prayer-start'
                || type === 'iqamah-start'
                || type === 'jamaat-10'
                || type === 'jamaat-start'
              );
            const adhaanVibrationEnabledRaw = await AsyncStorage.getItem(ADHAAN_VIBRATION_ENABLED_STORAGE_KEY).catch(() => null);
            const adhaanVibrationEnabled = adhaanVibrationEnabledRaw == null
              ? DEFAULT_ADHAAN_VIBRATION_ENABLED
              : adhaanVibrationEnabledRaw === 'true';

            return {
              shouldShowBanner: true,
              shouldShowList: true,
              shouldPlaySound: !suppressForegroundSound,
              shouldSetBadge: false,
              shouldVibrate: scope === PRAYER_NOTIFICATION_SCOPE && type === 'prayer-start'
                ? adhaanVibrationEnabled
                : true,
            };
          },
        });

        if (Platform.OS === 'android') {
          await notifications.setNotificationChannelAsync('jmn-general-v2', {
            name: 'JMN General Alerts',
            importance: notifications.AndroidImportance.HIGH,
            enableVibrate: true,
            vibrationPattern: [0, 250, 150, 250],
            lockscreenVisibility: notifications.AndroidNotificationVisibility.PUBLIC,
            sound: 'default',
          }).catch(() => {});
        }
      } catch {
        // Keep app startup resilient when notifications module is unavailable.
      }
    };

    void configureNotificationHandler();

    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AlertProvider>
        <SafeAreaProvider>
          <AppThemeProvider>
            <NightModeProvider>
              <InAppBannerProvider>
                <SystemBars />
                <Stack screenOptions={{ headerShown: false }} />
              </InAppBannerProvider>
            </NightModeProvider>
          </AppThemeProvider>
        </SafeAreaProvider>
      </AlertProvider>
    </GestureHandlerRootView>
  );
}
