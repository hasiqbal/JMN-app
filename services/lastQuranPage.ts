import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMushafTotalPages, type MushafLayout } from '@/constants/mushafJuzPages';

const KEY = '@quran_last_page_v1';

/** `page` counts from zero, as the reader does. */
export type LastQuranPage = { mushaf: MushafLayout; page: number };

export async function getLastQuranPage(): Promise<LastQuranPage | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Partial<LastQuranPage> | null;
    if (!saved || (saved.mushaf !== '15line' && saved.mushaf !== '16line')) return null;
    if (!Number.isInteger(saved.page) || saved.page! < 1 || saved.page! > getMushafTotalPages(saved.mushaf)) return null;
    return { mushaf: saved.mushaf, page: saved.page! };
  } catch {
    return null;
  }
}

export function saveLastQuranPage(last: LastQuranPage): void {
  void AsyncStorage.setItem(KEY, JSON.stringify(last)).catch(() => {});
}
