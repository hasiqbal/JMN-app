import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const startOfMinute = () => new Date(Math.floor(Date.now() / 60_000) * 60_000);

/** The current time to the minute. Updates on the minute and when the app is reopened. */
export function useMinuteClock(): Date {
  const [minute, setMinute] = useState(startOfMinute);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      setMinute((previous) => {
        const next = startOfMinute();
        return next.getTime() === previous.getTime() ? previous : next;
      });
      timer = setTimeout(update, 60_000 - (Date.now() % 60_000) + 15);
    };
    update();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return minute;
}
