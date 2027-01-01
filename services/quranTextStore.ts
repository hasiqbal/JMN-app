import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

/**
 * Keeps translations and tafsir that have been read once, so they open at once next time, even offline.
 * They are files in the phone's cache and not app settings, which have little room on Android.
 */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const folder = Platform.OS === 'web' || !FileSystem.cacheDirectory ? null : `${FileSystem.cacheDirectory}quran-text/`;
let folderReady: Promise<void> | null = null;

const fileFor = (key: string) => `${folder}${key.replace(/[^a-z0-9]+/gi, '-')}.json`;

export async function readQuranText<T>(key: string): Promise<T | null> {
  if (!folder) return null;
  try {
    const { savedAt, value } = JSON.parse(await FileSystem.readAsStringAsync(fileFor(key))) as { savedAt: number; value: T };
    return Date.now() - savedAt < MAX_AGE_MS ? value : null;
  } catch {
    return null;
  }
}

export async function saveQuranText<T>(key: string, value: T): Promise<void> {
  if (!folder) return;
  try {
    folderReady ??= FileSystem.makeDirectoryAsync(folder, { intermediates: true });
    await folderReady;
    await FileSystem.writeAsStringAsync(fileFor(key), JSON.stringify({ savedAt: Date.now(), value }));
  } catch {
    // It will be fetched again next time.
    folderReady = null;
  }
}
