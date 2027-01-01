import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { MUSHAF_TOTAL_PAGES, MushafLayout } from '@/constants/mushafJuzPages';

const LEGACY_QURAN_15LINE_BASE_URL =
  'https://raw.githubusercontent.com/hasiqbal/JMN-app/main/assets/images/Quran%2015%20line%20indo-pak/Full';
const LEGACY_QURAN_16LINE_BASE_URL =
  'https://raw.githubusercontent.com/hasiqbal/JMN-app/main/assets/images/Quran%2016%20line%20indo-pak/Full';

const QURAN_PRELOAD_STATE_STORAGE_KEY = '@quran_page_preload_state_v1';
type WarmupMode = 'auto' | 'manual';

export type QuranPreloadState = {
  totalPages: number;
  processedPages: number;
  completedPages: number;
  inProgress: boolean;
  autoWarmupAttempted: boolean;
  autoWarmupAttemptedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  updatedAt: string;
};

let warmupPromise: Promise<void> | null = null;
let hasLoggedLegacySourceWarning = false;
const inFlightPageDownloads = new Map<string, Promise<string>>();
const ensuredCacheDirectories = new Set<string>();

/** A download that receives nothing for this long is given up. */
const STALL_MS = 15_000;
/** A scan is never smaller than this. An error page is. */
const SMALLEST_PAGE_BYTES = 40_000;

// Pages being read go first: one on screen, then its neighbours, then the download of the whole Quran.
let urgentDownloads = 0;
let readerDownloads = 0;
let whenQuiet: (() => void)[] = [];
function announceQuiet() {
  const waiting = whenQuiet;
  whenQuiet = [];
  waiting.forEach((go) => go());
}
async function waitWhile(busy: () => boolean) {
  while (busy()) await new Promise<void>((resolve) => { whenQuiet.push(resolve); });
}

async function downloadPage(url: string, to: string): Promise<void> {
  let fail: (error: Error) => void = () => {};
  const stalled = new Promise<never>((_, reject) => { fail = reject; });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const giveUp = () => { fail(new Error('Download stalled')); void download.cancelAsync().catch(() => {}); };
  const stillComing = () => { clearTimeout(timer); timer = setTimeout(giveUp, STALL_MS); };
  const download = FileSystem.createDownloadResumable(url, to, {}, stillComing);
  stillComing();
  try {
    const result = await Promise.race([download.downloadAsync(), stalled]);
    if (!result) throw new Error('Download stopped');
    if (result.status !== 200) throw new Error(`Status ${result.status}`);
    const info = await FileSystem.getInfoAsync(to);
    if (!info.exists || info.size < SMALLEST_PAGE_BYTES) throw new Error('Not a page');
  } finally {
    clearTimeout(timer);
  }
}

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function getQuranPagesBaseUrl(mushaf: MushafLayout): string {
  const directBase =
    mushaf === '16line'
      ? process.env.EXPO_PUBLIC_QURAN_16LINE_BASE_URL
      : process.env.EXPO_PUBLIC_QURAN_15LINE_BASE_URL;

  if (directBase?.trim()) {
    return trimTrailingSlash(directBase.trim());
  }

  const sharedCdnBase = process.env.EXPO_PUBLIC_QURAN_PAGES_CDN_BASE_URL?.trim();
  if (sharedCdnBase) {
    return `${trimTrailingSlash(sharedCdnBase)}/${mushaf}`;
  }

  if (!hasLoggedLegacySourceWarning) {
    hasLoggedLegacySourceWarning = true;
    console.warn(
      '[QuranPageCache] Falling back to legacy GitHub raw URLs. Configure EXPO_PUBLIC_QURAN_PAGES_CDN_BASE_URL or EXPO_PUBLIC_QURAN_15LINE_BASE_URL/EXPO_PUBLIC_QURAN_16LINE_BASE_URL for best performance.',
    );
  }

  return mushaf === '16line' ? LEGACY_QURAN_16LINE_BASE_URL : LEGACY_QURAN_15LINE_BASE_URL;
}

function getMushafPageFileNumber(mushaf: MushafLayout, pageZeroBased: number): number {
  const pageOneBased = pageZeroBased + 1;
  if (mushaf === '15line' && pageOneBased <= 2) {
    // Preserve the existing special mapping where pages 1 and 2 both use 2.jpg.
    return 2;
  }
  return pageOneBased;
}

function getRemoteQuranPageUrls(mushaf: MushafLayout, pageZeroBased: number): string[] {
  const fileNumber = getMushafPageFileNumber(mushaf, pageZeroBased);
  const base = trimTrailingSlash(getQuranPagesBaseUrl(mushaf));
  const urls: string[] = [`${base}/${fileNumber}.jpg`];

  // Some production buckets keep Quran pages under a nested "Full" folder.
  if (!base.toLowerCase().endsWith('/full')) {
    urls.push(`${base}/Full/${fileNumber}.jpg`);
  }

  const legacyBase =
    mushaf === '16line' ? LEGACY_QURAN_16LINE_BASE_URL : LEGACY_QURAN_15LINE_BASE_URL;
  const legacyUrl = `${legacyBase}/${fileNumber}.jpg`;
  if (!urls.includes(legacyUrl)) {
    urls.push(legacyUrl);
  }

  return urls;
}

function getRootDirectory(): string {
  const root = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
  if (!root) {
    throw new Error('No writable filesystem directory available for Quran page cache.');
  }
  return root;
}

function getCachedPagePath(mushaf: MushafLayout, pageZeroBased: number): string {
  const root = getRootDirectory();
  const fileNumber = getMushafPageFileNumber(mushaf, pageZeroBased);
  return `${root}quran-pages/${mushaf}/${fileNumber}.jpg`;
}

function getPageDownloadKey(mushaf: MushafLayout, pageZeroBased: number): string {
  return `${mushaf}:${getMushafPageFileNumber(mushaf, pageZeroBased)}`;
}

async function getLocalCachedPageCount(): Promise<{ totalPages: number; cachedPages: number }> {
  let cachedPages = 0;
  const layouts: MushafLayout[] = ['15line', '16line'];
  const totalPages = MUSHAF_TOTAL_PAGES['15line'] + MUSHAF_TOTAL_PAGES['16line'];

  for (const layout of layouts) {
    for (let page = 0; page < MUSHAF_TOTAL_PAGES[layout]; page += 1) {
      const target = getCachedPagePath(layout, page);
      try {
        const info = await FileSystem.getInfoAsync(target);
        if (info.exists) {
          cachedPages += 1;
        }
      } catch {
        // Ignore per-file filesystem errors and continue counting.
      }
    }
  }

  return { totalPages, cachedPages };
}

async function ensureCacheDirectory(dirPath: string): Promise<void> {
  if (ensuredCacheDirectories.has(dirPath)) return;
  await FileSystem.makeDirectoryAsync(dirPath, { intermediates: true });
  ensuredCacheDirectories.add(dirPath);
}

async function savePreloadState(partial: Partial<QuranPreloadState>): Promise<void> {
  const existing = await getQuranPreloadState();
  const next: QuranPreloadState = {
    totalPages: existing?.totalPages ?? (MUSHAF_TOTAL_PAGES['15line'] + MUSHAF_TOTAL_PAGES['16line']),
    processedPages: existing?.processedPages ?? 0,
    completedPages: existing?.completedPages ?? 0,
    inProgress: existing?.inProgress ?? false,
    autoWarmupAttempted: existing?.autoWarmupAttempted ?? false,
    autoWarmupAttemptedAt: existing?.autoWarmupAttemptedAt ?? null,
    startedAt: existing?.startedAt ?? null,
    completedAt: existing?.completedAt ?? null,
    updatedAt: new Date().toISOString(),
    ...partial,
  };

  await AsyncStorage.setItem(QURAN_PRELOAD_STATE_STORAGE_KEY, JSON.stringify(next));
}

export async function getQuranPreloadState(): Promise<QuranPreloadState | null> {
  try {
    const raw = await AsyncStorage.getItem(QURAN_PRELOAD_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuranPreloadState;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

/** For the reader. `urgent` is the page on screen; any other waits until that one is here. */
export async function getCachedQuranPageUri(mushaf: MushafLayout, pageZeroBased: number, urgent = false): Promise<string> {
  readerDownloads += 1;
  if (urgent) urgentDownloads += 1;
  try {
    if (!urgent) {
      // The reader asks for several pages in one go, and the one on screen may not be the first.
      await Promise.resolve();
      await waitWhile(() => urgentDownloads > 0);
    }
    return await savePage(mushaf, pageZeroBased);
  } finally {
    readerDownloads -= 1;
    if (urgent) urgentDownloads -= 1;
    announceQuiet();
  }
}

export async function discardQuranPage(mushaf: MushafLayout, pageZeroBased: number): Promise<void> {
  await FileSystem.deleteAsync(getCachedPagePath(mushaf, pageZeroBased), { idempotent: true }).catch(() => {});
}

async function savePage(mushaf: MushafLayout, pageZeroBased: number): Promise<string> {
  const dirPath = `${getRootDirectory()}quran-pages/${mushaf}`;
  const target = getCachedPagePath(mushaf, pageZeroBased);
  const downloadKey = getPageDownloadKey(mushaf, pageZeroBased);

  const existing = await FileSystem.getInfoAsync(target);
  if (existing.exists) {
    ensuredCacheDirectories.add(dirPath);
    return target;
  }

  const activeDownload = inFlightPageDownloads.get(downloadKey);
  if (activeDownload) {
    return activeDownload;
  }

  const nextDownload = (async () => {
    await ensureCacheDirectory(dirPath);

    // Re-check after awaiting directory setup to avoid duplicate downloads when
    // another caller completed the same file while this request was waiting.
    const latest = await FileSystem.getInfoAsync(target);
    if (latest.exists) {
      return target;
    }

    const remoteUrls = getRemoteQuranPageUrls(mushaf, pageZeroBased);
    const tempTarget = `${target}.download`;
    let lastError: unknown = null;

    for (const remoteUrl of remoteUrls) {
      try {
        await FileSystem.deleteAsync(tempTarget, { idempotent: true });
        await downloadPage(remoteUrl, tempTarget);
        await FileSystem.deleteAsync(target, { idempotent: true });
        await FileSystem.moveAsync({ from: tempTarget, to: target });
        return target;
      } catch (error) {
        lastError = error;
      }
    }

    const fileNumber = getMushafPageFileNumber(mushaf, pageZeroBased);
    const message = lastError instanceof Error ? lastError.message : String(lastError ?? 'Unknown error');
    throw new Error(
      `Unable to download Quran page ${fileNumber} (${mushaf}). Tried sources: ${remoteUrls.join(', ')}. Last error: ${message}`,
    );
  })();

  inFlightPageDownloads.set(downloadKey, nextDownload);

  try {
    return await nextDownload;
  } finally {
    if (inFlightPageDownloads.get(downloadKey) === nextDownload) {
      inFlightPageDownloads.delete(downloadKey);
    }
  }
}

export function runInitialQuranPageWarmup(mode: WarmupMode = 'manual'): Promise<void> {
  if (Platform.OS === 'web') {
    return Promise.resolve();
  }

  if (warmupPromise) {
    return warmupPromise;
  }

  warmupPromise = (async () => {
    const totalPages = MUSHAF_TOTAL_PAGES['15line'] + MUSHAF_TOTAL_PAGES['16line'];
    const state = await getQuranPreloadState();
    const isAlreadyComplete = Boolean(state?.completedAt) && (state?.completedPages ?? 0) >= totalPages;
    if (isAlreadyComplete) {
      return;
    }

    // If all files already exist locally, mark warmup complete without entering
    // in-progress download mode.
    const local = await getLocalCachedPageCount();
    if (local.cachedPages >= local.totalPages) {
      const completedAt = new Date().toISOString();
      await savePreloadState({
        totalPages: local.totalPages,
        processedPages: local.totalPages,
        completedPages: local.totalPages,
        inProgress: false,
        autoWarmupAttempted: mode === 'auto' ? true : (state?.autoWarmupAttempted ?? false),
        autoWarmupAttemptedAt: mode === 'auto'
          ? (state?.autoWarmupAttemptedAt ?? completedAt)
          : (state?.autoWarmupAttemptedAt ?? null),
        startedAt: state?.startedAt ?? completedAt,
        completedAt,
      });
      return;
    }

    // Auto-warmup should run only once after install to avoid repeated startup network load.
    if (mode === 'auto' && state?.autoWarmupAttempted) {
      return;
    }

    const startedAt = new Date().toISOString();
    let processedPages = 0;
    let completedPages = 0;

    await savePreloadState({
      totalPages,
      startedAt,
      inProgress: true,
      autoWarmupAttempted: mode === 'auto' ? true : (state?.autoWarmupAttempted ?? false),
      autoWarmupAttemptedAt: mode === 'auto' ? startedAt : (state?.autoWarmupAttemptedAt ?? null),
      completedAt: null,
      processedPages,
      completedPages,
    });

    const saveCheckpoint = async () => {
      await savePreloadState({
        totalPages,
        startedAt,
        inProgress: true,
        autoWarmupAttempted: mode === 'auto' ? true : (state?.autoWarmupAttempted ?? false),
        autoWarmupAttemptedAt: mode === 'auto' ? startedAt : (state?.autoWarmupAttemptedAt ?? null),
        completedAt: null,
        processedPages,
        completedPages,
      });
    };

    try {
      const layouts: MushafLayout[] = ['15line', '16line'];

      for (const layout of layouts) {
        for (let page = 0; page < MUSHAF_TOTAL_PAGES[layout]; page += 1) {
          try {
            await waitWhile(() => readerDownloads > 0);
            await savePage(layout, page);
            completedPages += 1;
          } catch {
            // Keep warmup resilient; individual pages can still lazy-download later.
          } finally {
            processedPages += 1;
            if (processedPages % 10 === 0) {
              await saveCheckpoint();
            }
          }
        }
      }

      const completedAt = completedPages >= totalPages ? new Date().toISOString() : null;
      await savePreloadState({
        totalPages,
        startedAt,
        inProgress: false,
        autoWarmupAttempted: mode === 'auto' ? true : (state?.autoWarmupAttempted ?? false),
        autoWarmupAttemptedAt: mode === 'auto' ? startedAt : (state?.autoWarmupAttemptedAt ?? null),
        completedAt,
        processedPages,
        completedPages,
      });
    } catch {
      await savePreloadState({
        totalPages,
        startedAt,
        inProgress: false,
        autoWarmupAttempted: mode === 'auto' ? true : (state?.autoWarmupAttempted ?? false),
        autoWarmupAttemptedAt: mode === 'auto' ? startedAt : (state?.autoWarmupAttemptedAt ?? null),
        completedAt: null,
        processedPages,
        completedPages,
      });
    }
  })().finally(() => {
    warmupPromise = null;
  });

  return warmupPromise;
}
