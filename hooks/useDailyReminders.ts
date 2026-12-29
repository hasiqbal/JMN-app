import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { fetchDailySunnah, getDailySunnahCached, type DailySunnahResult } from '@/services/sunnahReminderService';
import { fetchDailyQuranReminder, type DailyQuranResult } from '@/services/quranReminderService';

/** Today's hadith and verse, refreshed at midnight, every eight hours and when the app reopens. */
export function useDailyReminders(): { dailySunnah: DailySunnahResult | null; dailyQuran: DailyQuranResult | null } {
  const [dailySunnah, setDailySunnah] = useState<DailySunnahResult | null>(null);
  const [dailyQuran, setDailyQuran] = useState<DailyQuranResult | null>(null);

  const refreshDailySunnah = useCallback((forceRefresh = false) => {
    void fetchDailySunnah({ forceRefresh }).then((result) => {
      if (result) {
        setDailySunnah(result);
      }
    });
  }, []);

  const refreshDailyQuran = useCallback(() => {
    void fetchDailyQuranReminder().then((result) => {
      if (result) setDailyQuran(result);
    });
  }, []);

  useEffect(() => {
    let mounted = true;

    void getDailySunnahCached().then((cached) => {
      if (mounted && cached) {
        setDailySunnah(cached);
      }
    });

    refreshDailySunnah(true);

    return () => {
      mounted = false;
    };
  }, [refreshDailySunnah]);

  useEffect(() => {
    let midnightTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleMidnightRefresh = () => {
      const now = new Date();
      const nextMidnight = new Date(now);
      nextMidnight.setHours(24, 0, 5, 0);
      const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());

      midnightTimer = setTimeout(() => {
        refreshDailySunnah();
        refreshDailyQuran();
        scheduleMidnightRefresh();
      }, delay);
    };

    scheduleMidnightRefresh();

    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
    };
  }, [refreshDailyQuran, refreshDailySunnah]);

  useEffect(() => {
    let slotTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleNextSlotRefresh = () => {
      const now = new Date();
      const nextSlot = new Date(now);
      const currentUtcHour = now.getUTCHours();
      const nextBoundaryHour = (Math.floor(currentUtcHour / 8) + 1) * 8;
      nextSlot.setUTCHours(nextBoundaryHour, 0, 5, 0);
      const delay = Math.max(1000, nextSlot.getTime() - now.getTime());

      slotTimer = setTimeout(() => {
        refreshDailySunnah(true);
        scheduleNextSlotRefresh();
      }, delay);
    };

    scheduleNextSlotRefresh();

    return () => {
      if (slotTimer) clearTimeout(slotTimer);
    };
  }, [refreshDailySunnah]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshDailySunnah();
        refreshDailyQuran();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [refreshDailyQuran, refreshDailySunnah]);

  useEffect(() => {
    refreshDailyQuran();
  }, [refreshDailyQuran]);

  return { dailySunnah, dailyQuran };
}
