import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestPrayerNotificationRefresh } from '@/services/prayerNotificationRefreshBus';

/** Prayers whose adhaan and jamaat reminders someone has turned off. Everything is on until they do. */
const KEY = 'jmn_prayer_reminders_off_v1';

export async function getPrayersWithoutReminders(): Promise<string[]> {
  try {
    const saved: unknown = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
    return Array.isArray(saved) ? saved.filter((name): name is string => typeof name === 'string') : [];
  } catch {
    return []; // Never lose a reminder because of a storage problem.
  }
}

/** Saves the choice, then reschedules the phone's notifications. */
export async function setPrayerReminders(prayer: string, on: boolean): Promise<void> {
  const others = (await getPrayersWithoutReminders()).filter((name) => name !== prayer);
  await AsyncStorage.setItem(KEY, JSON.stringify(on ? others : [...others, prayer]));
  requestPrayerNotificationRefresh();
}
