import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { HOMEPAGE } from '@/constants/homepageConfig';
import { chooseReminder, type ReminderVariant } from '@/services/donationReminderRules';
import { getDonationReminder } from '@/services/donationReminderService';

/** After this long, the person is already busy in the app, so leave them alone until the next opening. */
const OPENING_WINDOW_MS = 10_000;

/**
 * Offers the donation pop-up once per opening of the app, and only while the
 * homepage is what the person is looking at. The rules are in
 * services/donationReminderRules.ts.
 */
export function useDonationReminder(params: {
  /** Homepage in view with nothing open on top of it. */
  ready: boolean;
  /** Today's jamaats, or null until the timetable has loaded. */
  jamaats: readonly Date[] | null;
  onShow: (variant: ReminderVariant) => void;
}) {
  const { ready, jamaats, onShow } = params;
  const [openedAt, setOpenedAt] = useState(() => Date.now());
  const answered = useRef(0);
  const wasAway = useRef(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') wasAway.current = true;
      else if (state === 'active' && wasAway.current) {
        wasAway.current = false;
        setOpenedAt(Date.now());
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!HOMEPAGE.popupTiming.enabled || !ready || !jamaats || answered.current === openedAt) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void getDonationReminder().then((record) => {
        if (cancelled || AppState.currentState === 'background') return;
        answered.current = openedAt;
        if (Date.now() - openedAt > OPENING_WINDOW_MS) return;
        const variant = chooseReminder(record, new Date(), jamaats, HOMEPAGE.popupTiming);
        if (variant) onShow(variant);
      });
    }, HOMEPAGE.popupTiming.delayMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [jamaats, onShow, openedAt, ready]);
}
