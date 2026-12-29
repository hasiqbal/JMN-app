import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { WidgetInfo } from 'react-native-android-widget';
import type { PrayerTimesData } from '@/services/prayerService';
import { syncIosHomePrayerWidget } from '@/services/iosWidgetSyncService';

const isExpoGo = Constants.appOwnership === 'expo';

/** Keeps the phone's home-screen prayer widget in step with the timetable. */
export function useHomeWidgetSync(data: PrayerTimesData | null): void {
  useEffect(() => {
    let cancelled = false;

    const syncWidget = async () => {
      const {
        HOME_PRAYER_WIDGET_NAME,
        HomeHeroPrayerWidget,
        buildHomePrayerWidgetPayload,
        persistHomePrayerWidgetPayload,
      } = await import('@/widgets/home-prayer-widget');

      const payload = buildHomePrayerWidgetPayload(data);

      void persistHomePrayerWidgetPayload(payload);

      if (cancelled) return;

      if (Platform.OS === 'android' && !isExpoGo) {
        const { requestWidgetUpdate } = await import('react-native-android-widget');
        void requestWidgetUpdate({
          widgetName: HOME_PRAYER_WIDGET_NAME,
          renderWidget: (widgetInfo: WidgetInfo) => <HomeHeroPrayerWidget payload={payload} widgetInfo={widgetInfo} />,
        }).catch((error: unknown) => {
          if (__DEV__) {
            console.warn('[Widget] Failed to request prayer widget update:', error);
          }
        });
        return;
      }

      if (Platform.OS === 'ios') {
        void syncIosHomePrayerWidget(payload);
      }
    };

    void syncWidget();

    return () => {
      cancelled = true;
    };
  }, [data]);
}
