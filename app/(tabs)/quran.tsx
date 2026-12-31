import React, { useState, useCallback, useEffect } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import BookOpen from 'lucide-react-native/dist/esm/icons/book-open';
import ChevronDown from 'lucide-react-native/dist/esm/icons/chevron-down';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import ChevronUp from 'lucide-react-native/dist/esm/icons/chevron-up';
import { Photo } from '@/components/ui/Photo';
import { Text } from '@/components/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Fonts, Night, Radius, Typography } from '@/constants/theme';
import { useNightMode } from '@/hooks/useNightMode';
import { getJuzEndPage, getJuzStartPage, getMushafTotalPages, getQuarterStartsInJuz } from '@/constants/mushafJuzPages';
import { getQuranPreloadState, runInitialQuranPageWarmup, type QuranPreloadState } from '@/services/quranPageCacheService';
import { setTabBarHidden } from '@/services/tabBarVisibility';

const QURAN_MUSHAF_LAYOUT_KEY = 'quran_mushaf_layout_v1';
const PENDING_OPEN_KEY = 'quran_pending_open_v1';

type MushafLayout = '15line' | '16line';

const ADHKAR_QURAN_SOURCE = 'adhkar-duas';
const QURAN_BG_IMAGE = require('../../assets/images/reciters/sky/tahjjud.jpg');

function toOrdinal(value: number): string {
  const abs = Math.abs(Math.trunc(value));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${abs}th`;
  const mod10 = abs % 10;
  if (mod10 === 1) return `${abs}st`;
  if (mod10 === 2) return `${abs}nd`;
  if (mod10 === 3) return `${abs}rd`;
  return `${abs}th`;
}

const SURAH_NAMES: Record<number, string> = {
  1: 'Al-Fatihah', 2: 'Al-Baqarah', 3: 'Ali Imran', 4: 'An-Nisa', 5: 'Al-Maidah',
  6: 'Al-Anam', 7: 'Al-Araf', 8: 'Al-Anfal', 9: 'At-Tawbah', 10: 'Yunus',
  11: 'Hud', 12: 'Yusuf', 13: 'Ar-Rad', 14: 'Ibrahim', 15: 'Al-Hijr',
  16: 'An-Nahl', 17: 'Al-Isra', 18: 'Al-Kahf', 19: 'Maryam', 20: 'Taha',
  21: 'Al-Anbiya', 22: 'Al-Hajj', 23: 'Al-Muminun', 24: 'An-Nur', 25: 'Al-Furqan',
  26: 'Ash-Shuara', 27: 'An-Naml', 28: 'Al-Qasas', 29: 'Al-Ankabut', 30: 'Ar-Rum',
  31: 'Luqman', 32: 'As-Sajdah', 33: 'Al-Ahzab', 34: 'Saba', 35: 'Fatir',
  36: 'Ya-Sin', 37: 'As-Saffat', 38: 'Sad', 39: 'Az-Zumar', 40: 'Ghafir',
  41: 'Fussilat', 42: 'Ash-Shura', 43: 'Az-Zukhruf', 44: 'Ad-Dukhan', 45: 'Al-Jathiyah',
  46: 'Al-Ahqaf', 47: 'Muhammad', 48: 'Al-Fath', 49: 'Al-Hujurat', 50: 'Qaf',
  51: 'Adh-Dhariyat', 52: 'At-Tur', 53: 'An-Najm', 54: 'Al-Qamar', 55: 'Ar-Rahman',
  56: 'Al-Waqiah', 57: 'Al-Hadid', 58: 'Al-Mujadila', 59: 'Al-Hashr', 60: 'Al-Mumtahanah',
  61: 'As-Saf', 62: 'Al-Jumuah', 63: 'Al-Munafiqun', 64: 'At-Taghabun', 65: 'At-Talaq',
  66: 'At-Tahrim', 67: 'Al-Mulk', 68: 'Al-Qalam', 69: 'Al-Haqqah', 70: 'Al-Maarij',
  71: 'Nuh', 72: 'Al-Jinn', 73: 'Al-Muzzammil', 74: 'Al-Muddaththir', 75: 'Al-Qiyamah',
  76: 'Al-Insan', 77: 'Al-Mursalat', 78: 'An-Naba', 79: 'An-Naziat', 80: 'Abasa',
  81: 'At-Takwir', 82: 'Al-Infitar', 83: 'Al-Mutaffifin', 84: 'Al-Inshiqaq', 85: 'Al-Buruj',
  86: 'At-Tariq', 87: 'Al-Ala', 88: 'Al-Ghashiyah', 89: 'Al-Fajr', 90: 'Al-Balad',
  91: 'Ash-Shams', 92: 'Al-Layl', 93: 'Ad-Duha', 94: 'Ash-Sharh', 95: 'At-Tin',
  96: 'Al-Alaq', 97: 'Al-Qadr', 98: 'Al-Bayyinah', 99: 'Az-Zalzalah', 100: 'Al-Adiyat',
  101: 'Al-Qariah', 102: 'At-Takathur', 103: 'Al-Asr', 104: 'Al-Humazah', 105: 'Al-Fil',
  106: 'Quraysh', 107: 'Al-Maun', 108: 'Al-Kawthar', 109: 'Al-Kafirun', 110: 'An-Nasr',
  111: 'Al-Masad', 112: 'Al-Ikhlas', 113: 'Al-Falaq', 114: 'An-Nas',
};

const SURAH_START_PAGE: Record<number, number> = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187,
  10: 208, 11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293,
  19: 305, 20: 312, 21: 322, 22: 333, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377,
  28: 385, 29: 396, 30: 404, 31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440,
  37: 446, 38: 453, 39: 458, 40: 467, 41: 477, 42: 483, 43: 489, 44: 496, 45: 499,
  46: 502, 47: 507, 48: 511, 49: 515, 50: 518, 51: 520, 52: 523, 53: 526, 54: 528,
  55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549, 61: 551, 62: 553, 63: 554,
  64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568, 71: 570, 72: 572,
  73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585, 81: 586,
  82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599,
  100: 599, 101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602,
  108: 602, 109: 603, 110: 603, 111: 603, 112: 604, 113: 604, 114: 604,
};

const SURAH_START_PAGE_15LINE_BUTTONS: Record<number, number> = {
  1: 2, 2: 3, 3: 51, 4: 78, 5: 107, 6: 129, 7: 152, 8: 178, 9: 188,
  10: 209, 11: 222, 12: 236, 13: 250, 14: 256, 15: 262, 16: 268, 17: 283, 18: 294,
  19: 306, 20: 313, 21: 323, 22: 332, 23: 343, 24: 351, 25: 360, 26: 367, 27: 377,
  28: 386, 29: 397, 30: 405, 31: 412, 32: 416, 33: 419, 34: 429, 35: 435, 36: 441,
  37: 446, 38: 453, 39: 459, 40: 468, 41: 478, 42: 484, 43: 490, 44: 496, 45: 499,
  46: 503, 47: 507, 48: 512, 49: 516, 50: 519, 51: 521, 52: 524, 53: 527, 54: 529,
  55: 532, 56: 535, 57: 538, 58: 543, 59: 546, 60: 550, 61: 552, 62: 554, 63: 555,
  64: 557, 65: 559, 66: 561, 67: 563, 68: 565, 69: 568, 70: 570, 71: 572, 72: 574,
  73: 577, 74: 579, 75: 581, 76: 583, 77: 585, 78: 587, 79: 588, 80: 590, 81: 591,
  82: 592, 83: 593, 84: 595, 85: 596, 86: 597, 87: 598, 88: 599, 89: 599, 90: 601,
  91: 601, 92: 602, 93: 603, 94: 603, 95: 604, 96: 604, 97: 605, 98: 605, 99: 606,
  100: 606, 101: 607, 102: 607, 103: 608, 104: 608, 105: 608, 106: 609, 107: 609,
  108: 609, 109: 609, 110: 610, 111: 610, 112: 610, 113: 611, 114: 611,
};

const SURAH_START_PAGE_16LINE_BUTTONS: Record<number, number> = {
  1: 2, 2: 3, 3: 46, 4: 70, 5: 97, 6: 116, 7: 137, 8: 160, 9: 169,
  10: 188, 11: 200, 12: 213, 13: 225, 14: 231, 15: 236, 16: 241, 17: 255, 18: 265,
  19: 276, 20: 282, 21: 291, 22: 300, 23: 309, 24: 316, 25: 325, 26: 331, 27: 340,
  28: 348, 29: 358, 30: 365, 31: 371, 32: 374, 33: 377, 34: 386, 35: 392, 36: 397,
  37: 402, 38: 409, 39: 413, 40: 421, 41: 430, 42: 435, 43: 441, 44: 447, 45: 449,
  46: 453, 47: 457, 48: 461, 49: 464, 50: 467, 51: 469, 52: 472, 53: 474, 54: 476,
  55: 479, 56: 482, 57: 485, 58: 489, 59: 492, 60: 496, 61: 498, 62: 500, 63: 501,
  64: 503, 65: 505, 66: 507, 67: 509, 68: 511, 69: 513, 70: 515, 71: 517, 72: 519,
  73: 521, 74: 522, 75: 524, 76: 525, 77: 527, 78: 529, 79: 530, 80: 531, 81: 533,
  82: 533, 83: 534, 84: 535, 85: 536, 86: 537, 87: 538, 88: 538, 89: 539, 90: 540,
  91: 541, 92: 541, 93: 542, 94: 542, 95: 543, 96: 543, 97: 544, 98: 544, 99: 545,
  100: 545, 101: 545, 102: 546, 103: 546, 104: 546, 105: 547, 106: 547, 107: 547,
  108: 547, 109: 548, 110: 548, 111: 548, 112: 548, 113: 549, 114: 549,
};

const JUZ_SURAH_MAP: Record<number, number[]> = {
  1: [1, 2],
  2: [2],
  3: [2, 3],
  4: [3, 4],
  5: [4],
  6: [4, 5],
  7: [5, 6],
  8: [6, 7],
  9: [7, 8],
  10: [8, 9],
  11: [9, 10, 11],
  12: [11, 12],
  13: [12, 13, 14, 15],
  14: [15, 16],
  15: [17, 18],
  16: [18, 19, 20],
  17: [21, 22],
  18: [23, 24, 25],
  19: [25, 26, 27],
  20: [27, 28, 29],
  21: [29, 30, 31, 32, 33],
  22: [33, 34, 35, 36],
  23: [36, 37, 38, 39],
  24: [39, 40, 41],
  25: [41, 42, 43, 44, 45],
  26: [46, 47, 48, 49, 50, 51],
  27: [51, 52, 53, 54, 55, 56, 57],
  28: [58, 59, 60, 61, 62, 63, 64, 65, 66],
  29: [67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77],
  30: [78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114],
};

function chapterForMushafPage(targetPage: number): number {
  const oneBasedPage = targetPage + 1;
  let chapter = 1;
  for (let s = 1; s <= 114; s += 1) {
    if ((SURAH_START_PAGE[s] ?? 999) <= oneBasedPage) {
      chapter = s;
    } else {
      break;
    }
  }
  return chapter;
}

function getDisplayedJuzPage(layout: MushafLayout, page: number): number {
  return layout === '16line' ? page + 2 : page + 1;
}

function pickParamValue(value: string | string[] | undefined): string | undefined {
  if (!value) return undefined;
  return Array.isArray(value) ? value[0] : value;
}

function normalizePrayerTimeParam(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return value === 'after-dhuhr' ? 'after-zuhr' : value;
}

function toProgressPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
}

function getSurahPageRange(layout: MushafLayout, chapter: number): { startPage: number; endPage: number } {
  const startMap = layout === '15line'
    ? SURAH_START_PAGE_15LINE_BUTTONS
    : layout === '16line'
      ? SURAH_START_PAGE_16LINE_BUTTONS
      : SURAH_START_PAGE;

  const surahOpenOffset = layout === '15line'
    ? -1
    : layout === '16line'
      ? (chapter === 1 ? -3 : -2)
      : 0;

  const startPage = Math.max(1, (startMap[chapter] ?? 1) + surahOpenOffset);
  const nextStart = startMap[chapter + 1];
  const endPage = Math.max(
    startPage,
    nextStart !== undefined
      ? (nextStart + surahOpenOffset - 1)
      : getMushafTotalPages(layout)
  );

  return { startPage, endPage };
}

export default function QuranScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    source?: string | string[];
    autoOpen?: string | string[];
    chapter?: string | string[];
    page?: string | string[];
    prayerTime?: string | string[];
    group?: string | string[];
  }>();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { nightMode } = useNightMode();
  const [refreshing, setRefreshing] = useState(false);
  const [, setLastUpdated] = useState(() => new Date());
  const [mushafLayout, setMushafLayout] = useState<MushafLayout>('15line');
  const [selectedMushaf, setSelectedMushaf] = useState<MushafLayout | null>(null);
  const [selectedJuz, setSelectedJuz] = useState<number | null>(null);
  const [expandedJuz, setExpandedJuz] = useState<number | null>(1);
  const [selectedQuarter, setSelectedQuarter] = useState<{ juz: number; quarter: number } | null>(null);
  const [selectedSurah, setSelectedSurah] = useState<number | null>(null);
  const [, setPendingOpenLabel] = useState('None');
  const [isStateHydrated, setIsStateHydrated] = useState(false);
  const [preloadState, setPreloadState] = useState<QuranPreloadState | null>(null);
  const [isStartingDownload, setIsStartingDownload] = useState(false);
  const processedAdhkarAutoOpenRef = React.useRef<string | null>(null);
  const [listBy, setListBy] = useState<'juz' | 'surah'>('juz');

  useFocusEffect(
    useCallback(() => {
      setTabBarHidden(false);
      return () => {
        setTabBarHidden(false);
      };
    }, [])
  );

  const sourceParam = pickParamValue(params.source);
  const autoOpenParam = pickParamValue(params.autoOpen);
  const chapterParam = Number(pickParamValue(params.chapter));
  const pageParam = Number(pickParamValue(params.page));
  const prayerTimeParam = normalizePrayerTimeParam(pickParamValue(params.prayerTime));
  const groupParam = pickParamValue(params.group);

  const openReaderScreen = useCallback((startPage: number, endPage: number, extraParams?: Record<string, string>) => {
    router.push({
      pathname: '/quran-reader',
      params: {
        startPage: String(startPage),
        endPage: String(endPage),
        mushaf: mushafLayout,
        ...(extraParams ?? {}),
      },
    } as any);
  }, [router, mushafLayout]);

  const loadQuranState = useCallback(async () => {
    try {
      const [storedLayout, pendingOpen] = await Promise.all([
        AsyncStorage.getItem(QURAN_MUSHAF_LAYOUT_KEY),
        AsyncStorage.getItem(PENDING_OPEN_KEY),
      ]);

      if (storedLayout === '15line' || storedLayout === '16line') {
        setMushafLayout(storedLayout);
      }

      if (!pendingOpen) {
        setPendingOpenLabel('None');
        return;
      }

      const [chapterRaw, pageRaw] = pendingOpen.split('|');
      const chapter = Number(chapterRaw);
      const page = Number(pageRaw);
      if (Number.isFinite(chapter) && Number.isFinite(page)) {
        setPendingOpenLabel(`Surah ${chapter} · Page ${page}`);
      } else if (Number.isFinite(chapter)) {
        setPendingOpenLabel(`Surah ${chapter}`);
      } else {
        setPendingOpenLabel('None');
      }
    } finally {
      setIsStateHydrated(true);
    }
  }, []);

  useEffect(() => {
    setIsStateHydrated(false);
    loadQuranState().catch(() => {
      setPendingOpenLabel('None');
    });
  }, [loadQuranState]);

  const loadPreloadState = useCallback(async () => {
    try {
      const next = await getQuranPreloadState();
      setPreloadState(next);
    } catch {
      setPreloadState(null);
    }
  }, []);

  useEffect(() => {
    void loadPreloadState();
  }, [loadPreloadState]);

  useEffect(() => {
    if (!preloadState?.inProgress && !isStartingDownload) return;

    const intervalId = setInterval(() => {
      void loadPreloadState();
    }, 1600);

    return () => clearInterval(intervalId);
  }, [isStartingDownload, loadPreloadState, preloadState?.inProgress]);

  const handleDownloadPages = useCallback(async () => {
    setIsStartingDownload(true);
    try {
      await runInitialQuranPageWarmup('manual');
    } finally {
      setIsStartingDownload(false);
      setLastUpdated(new Date());
      await loadPreloadState();
    }
  }, [loadPreloadState]);

  const chooseMushaf = useCallback(async (nextLayout: MushafLayout) => {
    setMushafLayout(nextLayout);
    setSelectedMushaf(nextLayout);
    setSelectedJuz(null);
    setExpandedJuz(1);
    setSelectedQuarter(null);
    setSelectedSurah(null);
    await AsyncStorage.setItem(QURAN_MUSHAF_LAYOUT_KEY, nextLayout);
  }, []);

  const chooseJuz = useCallback(async (juz: number) => {
    const targetPage = getJuzStartPage(mushafLayout, juz);
    const chapter = chapterForMushafPage(targetPage);
    setSelectedJuz(juz);
    setExpandedJuz(juz);
    setSelectedQuarter(null);
    setSelectedSurah(null);
    setPendingOpenLabel(`Surah ${chapter} · Page ${targetPage}`);
    setLastUpdated(new Date());
    await AsyncStorage.setItem(PENDING_OPEN_KEY, `${chapter}|${targetPage}`);
    openReaderScreen(targetPage, getJuzEndPage(mushafLayout, juz), {
      navMode: 'juz',
      juz: String(juz),
    });
  }, [mushafLayout, openReaderScreen]);

  const chooseQuarterInJuz = useCallback(async (juz: number, quarter: number) => {
    const quarterStart = getQuarterStartsInJuz(mushafLayout, juz).find((item) => item.quarter === quarter);
    const targetPage = quarterStart?.page ?? getJuzStartPage(mushafLayout, juz);
    const chapter = chapterForMushafPage(targetPage);
    setSelectedJuz(juz);
    setExpandedJuz(juz);
    setSelectedQuarter({ juz, quarter });
    setSelectedSurah(null);
    setPendingOpenLabel(`Surah ${chapter} · Page ${targetPage}`);
    setLastUpdated(new Date());
    await AsyncStorage.setItem(PENDING_OPEN_KEY, `${chapter}|${targetPage}`);
    openReaderScreen(targetPage, getJuzEndPage(mushafLayout, juz), {
      navMode: 'quarter',
      juz: String(juz),
      quarter: String(quarter),
    });
  }, [mushafLayout, openReaderScreen]);

  const chooseSurahInJuz = useCallback(async (chapter: number) => {
    const { startPage: targetPage, endPage } = getSurahPageRange(mushafLayout, chapter);
    setSelectedSurah(chapter);
    setSelectedQuarter(null);
    setPendingOpenLabel(`Surah ${chapter} · Page ${targetPage}`);
    setLastUpdated(new Date());
    await AsyncStorage.setItem(PENDING_OPEN_KEY, `${chapter}|${targetPage}`);
    openReaderScreen(targetPage, endPage);
  }, [mushafLayout, openReaderScreen]);

  useEffect(() => {
    if (!isStateHydrated) return;

    const hasAutoOpenRequest = sourceParam === ADHKAR_QURAN_SOURCE && autoOpenParam === '1' && Number.isFinite(chapterParam);
    if (!hasAutoOpenRequest) return;

    const chapter = Math.floor(chapterParam);
    if (chapter < 1 || chapter > 114) return;
    const pageOverride = Number.isFinite(pageParam) && pageParam >= 1
      ? Math.floor(pageParam) - 1
      : null;

    const requestKey = `${mushafLayout}|${chapter}|${pageOverride ?? ''}|${prayerTimeParam ?? ''}|${groupParam ?? ''}`;
    if (processedAdhkarAutoOpenRef.current === requestKey) return;
    processedAdhkarAutoOpenRef.current = requestKey;

    const { startPage, endPage } = getSurahPageRange(mushafLayout, chapter);
    const effectiveStartPage = pageOverride ?? startPage;
    const sourceParams: Record<string, string> = {
      navMode: 'surah',
      chapter: String(chapter),
      source: ADHKAR_QURAN_SOURCE,
    };
    if (prayerTimeParam) {
      sourceParams.prayerTime = prayerTimeParam;
    }
    if (groupParam && groupParam.trim().length > 0) {
      sourceParams.group = groupParam;
    }

    setSelectedMushaf(mushafLayout);
    setSelectedSurah(chapter);
    setSelectedQuarter(null);
    setSelectedJuz(null);
    setExpandedJuz(1);
    setPendingOpenLabel(`Surah ${chapter} · Page ${effectiveStartPage}`);
    setLastUpdated(new Date());

    AsyncStorage.setItem(PENDING_OPEN_KEY, `${chapter}|${effectiveStartPage}`).catch(() => {});
    openReaderScreen(effectiveStartPage, endPage, sourceParams);
  }, [autoOpenParam, chapterParam, groupParam, isStateHydrated, mushafLayout, openReaderScreen, pageParam, prayerTimeParam, sourceParam]);

  const onPullRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadQuranState(), loadPreloadState()]);
      setLastUpdated(new Date());
    } finally {
      setRefreshing(false);
    }
  }, [loadPreloadState, loadQuranState]);

  const totalPages = preloadState?.totalPages ?? 0;
  const processedPages = preloadState?.processedPages ?? 0;
  const completedPages = preloadState?.completedPages ?? 0;
  const isDownloadComplete = totalPages > 0 && completedPages >= totalPages;
  const isDownloadInProgress = Boolean(preloadState?.inProgress) || isStartingDownload;
  const progressPercent = toProgressPercent(completedPages, totalPages);
  const hasUncachedPages = totalPages > 0 && completedPages < totalPages;
  const downloadButtonLabel = isDownloadInProgress
    ? `Downloading… ${progressPercent}%`
    : isDownloadComplete
      ? 'Download again'
      : hasUncachedPages
        ? 'Download remaining pages'
        : 'Download Quran pages';

  const chapters = Array.from({ length: 114 }, (_, index) => index + 1);
  const night = nightMode;
  const pages = (from: number, to: number) => {
    const [first, last] = [getDisplayedJuzPage(mushafLayout, from), getDisplayedJuzPage(mushafLayout, to)];
    return first === last ? `Page ${first}` : `Pages ${first}–${last}`;
  };

  return (
    <View style={[styles.screen, night && styles.screenNight]}>
      {isFocused ? <StatusBar style="light" /> : null}
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={onPullRefresh} refreshing={refreshing} tintColor={Colors.gold} />}
      >
        <Photo source={QURAN_BG_IMAGE} style={styles.hero}>
          <LinearGradient colors={['#0c1f1a80', '#0c1f1a99', '#12352ff2']} locations={[0, 0.5, 1]} style={[styles.heroShade, { paddingTop: insets.top + 22 }]}>
            <Text maxFontSizeMultiplier={1.2} style={styles.titleArabic}>القرآن الكريم</Text>
            <Text accessibilityRole="header" maxFontSizeMultiplier={1.2} style={styles.title}>Quran</Text>
          </LinearGradient>
        </Photo>

        <View style={styles.page}>
          {!selectedMushaf ? (
            <>
              <Text accessibilityRole="header" style={[styles.heading, night && styles.textNight]}>Choose your Quran</Text>
              {(['15line', '16line'] as MushafLayout[]).map((layout) => (
                <Pressable
                  key={layout}
                  accessibilityRole="button"
                  onPress={() => chooseMushaf(layout)}
                  style={({ pressed }) => [styles.mushaf, night && styles.cardNight, pressed && styles.pressed]}
                >
                  <BookOpen color={night ? Night.gold : Colors.gold} size={26} strokeWidth={1.75} />
                  <View style={styles.fill}>
                    <Text style={[styles.mushafTitle, night && styles.textNight]}>{layout === '16line' ? '16-Line Quran' : '15-Line Quran'}</Text>
                    <Text style={[styles.note, night && styles.noteNight]}>Open by Juz or Surah</Text>
                  </View>
                  <ChevronRight color={night ? Night.accent : Colors.forest} size={22} strokeWidth={1.75} />
                </Pressable>
              ))}
            </>
          ) : (
            <>
              <View style={styles.chosen}>
                <Text accessibilityRole="header" style={[styles.heading, styles.fill, night && styles.textNight]}>
                  {selectedMushaf === '16line' ? '16-Line Quran' : '15-Line Quran'}
                </Text>
                <Pressable
                  accessibilityLabel="Choose another Quran"
                  accessibilityRole="button"
                  onPress={() => {
                    setSelectedMushaf(null);
                    setExpandedJuz(1);
                    setSelectedJuz(null);
                    setSelectedQuarter(null);
                    setSelectedSurah(null);
                  }}
                  style={({ pressed }) => [styles.change, night && styles.cardNight, pressed && styles.pressed]}
                >
                  <Text style={[styles.changeText, night && styles.accentNight]}>Change</Text>
                </Pressable>
              </View>

              <View style={[styles.segments, night && styles.segmentsNight]}>
                {(['juz', 'surah'] as const).map((value) => (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: listBy === value }}
                    onPress={() => setListBy(value)}
                    style={[styles.segment, listBy === value && styles.segmentOn]}
                  >
                    <Text style={[styles.segmentText, night && styles.textNight, listBy === value && styles.segmentTextOn]}>{value === 'juz' ? 'By Juz' : 'By Surah'}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={[styles.list, night && styles.cardNight]}>
                {listBy === 'surah' ? chapters.map((chapter, index) => {
                  const range = getSurahPageRange(mushafLayout, chapter);
                  return (
                    <Pressable
                      key={chapter}
                      accessibilityRole="button"
                      onPress={() => chooseSurahInJuz(chapter)}
                      style={({ pressed }) => [styles.row, index > 0 && styles.line, index > 0 && night && styles.lineNight, selectedSurah === chapter && (night ? styles.markNight : styles.mark), pressed && styles.pressed]}
                    >
                      <Text style={[styles.number, night && styles.goldNight]}>{chapter}</Text>
                      <Text style={[styles.rowTitle, styles.fill, night && styles.textNight]}>{SURAH_NAMES[chapter]}</Text>
                      <Text style={[styles.pages, night && styles.noteNight]}>{pages(range.startPage, range.startPage).replace('Page ', 'p. ')}</Text>
                    </Pressable>
                  );
                }) : Array.from({ length: 30 }, (_, index) => index + 1).map((juz) => {
                  const open = expandedJuz === juz;
                  return (
                    <View key={juz} style={[juz > 1 && styles.line, juz > 1 && night && styles.lineNight]}>
                      <View style={[styles.juz, selectedJuz === juz && (night ? styles.markNight : styles.mark)]}>
                        <Pressable accessibilityLabel={`Open Juz ${juz}`} accessibilityRole="button" onPress={() => chooseJuz(juz)} style={({ pressed }) => [styles.juzOpen, pressed && styles.pressed]}>
                          <Text style={[styles.rowTitle, night && styles.textNight]}>{`Juz ${juz}`}</Text>
                          <Text style={[styles.note, night && styles.noteNight]}>{pages(getJuzStartPage(mushafLayout, juz), getJuzEndPage(mushafLayout, juz))}</Text>
                        </Pressable>
                        <Pressable
                          accessibilityLabel={`Quarters and Surahs in Juz ${juz}`}
                          accessibilityRole="button"
                          accessibilityState={{ expanded: open }}
                          onPress={() => setExpandedJuz(open ? null : juz)}
                          style={({ pressed }) => [styles.expand, pressed && styles.pressed]}
                        >
                          {open ? <ChevronUp color={night ? Night.accent : Colors.forest} size={22} strokeWidth={1.75} /> : <ChevronDown color={night ? Night.accent : Colors.forest} size={22} strokeWidth={1.75} />}
                        </Pressable>
                      </View>
                      {open ? (
                        <View style={styles.inside}>
                          <Text style={[styles.label, night && styles.noteNight]}>Quarters</Text>
                          <View style={styles.chips}>
                            {getQuarterStartsInJuz(mushafLayout, juz).map((item) => {
                              const chosen = selectedQuarter?.juz === juz && selectedQuarter.quarter === item.quarter;
                              return (
                                <Pressable
                                  key={item.quarter}
                                  accessibilityRole="button"
                                  onPress={() => chooseQuarterInJuz(juz, item.quarter)}
                                  style={({ pressed }) => [styles.chip, styles.quarter, night && styles.chipNight, chosen && styles.chipOn, pressed && styles.pressed]}
                                >
                                  <Text style={[styles.chipText, night && styles.textNight, chosen && styles.chipTextOn]}>{`${toOrdinal(item.quarter)} quarter`}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                          <Text style={[styles.label, night && styles.noteNight]}>Surahs</Text>
                          <View style={styles.chips}>
                            {(JUZ_SURAH_MAP[juz] ?? []).map((chapter) => {
                              const chosen = selectedSurah === chapter;
                              return (
                                <Pressable
                                  key={chapter}
                                  accessibilityRole="button"
                                  onPress={() => chooseSurahInJuz(chapter)}
                                  style={({ pressed }) => [styles.chip, night && styles.chipNight, chosen && styles.chipOn, pressed && styles.pressed]}
                                >
                                  <Text style={[styles.chipText, night && styles.textNight, chosen && styles.chipTextOn]}>{SURAH_NAMES[chapter] ?? `Surah ${chapter}`}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </>
          )}

          <View style={[styles.download, night && styles.downloadNight]}>
            <Text style={[styles.rowTitle, night && styles.textNight]}>Read without internet</Text>
            <Text style={[styles.note, night && styles.noteNight]}>
              {totalPages > 0
                ? `${completedPages} of ${totalPages} pages saved on this phone${processedPages > completedPages ? ` (${processedPages} checked)` : ''}`
                : 'Download all Quran pages for faster offline opening.'}
            </Text>
            {totalPages > 0 ? (
              <View accessibilityLabel={`${progressPercent}% saved`} style={[styles.track, night && styles.trackNight]}>
                <View style={[styles.trackFill, { width: `${progressPercent}%` }]} />
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              disabled={isDownloadInProgress}
              onPress={() => { void handleDownloadPages(); }}
              style={({ pressed }) => [styles.downloadButton, (pressed || isDownloadInProgress) && styles.pressed]}
            >
              <Text style={styles.downloadText}>{downloadButtonLabel}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  screen: { flex: 1, backgroundColor: Colors.background },
  screenNight: { backgroundColor: Night.bg },
  content: { paddingBottom: 28 },
  hero: { backgroundColor: Colors.forestDeep },
  heroShade: { alignItems: 'stretch', paddingHorizontal: 16, paddingBottom: 20 },
  titleArabic: { fontFamily: 'IndopakNastaleeq', color: Colors.goldOnGreen, fontSize: 30, lineHeight: 62, textAlign: 'center' },
  title: { fontFamily: Fonts.heading, color: '#ffffff', fontSize: 30, lineHeight: 40, textAlign: 'center' },
  page: { gap: 12, paddingHorizontal: 16, paddingTop: 20 },
  heading: { ...Typography.titleLarge, color: Colors.forest },
  textNight: { color: Night.text },
  noteNight: { color: Night.textSub },
  goldNight: { color: Night.gold },
  accentNight: { color: Night.accent },
  note: { color: Colors.textSecondary, fontSize: 14.5, lineHeight: 20 },
  cardNight: { backgroundColor: Night.surfaceAlt, borderColor: Night.borderStrong },
  mushaf: {
    minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12,
    borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface,
  },
  mushafTitle: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 18, lineHeight: 25 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  change: { minHeight: 44, width: 92, justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface },
  changeText: { fontFamily: Fonts.semibold, color: Colors.forest, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  segments: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: Radius.md, backgroundColor: Colors.band },
  segmentsNight: { backgroundColor: Night.surface },
  segment: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: Radius.sm },
  segmentOn: { backgroundColor: Colors.forest },
  segmentText: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 15.5, lineHeight: 21, textAlign: 'center' },
  segmentTextOn: { color: '#ffffff' },
  list: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, overflow: 'hidden' },
  line: { borderTopWidth: 1, borderTopColor: Colors.border },
  lineNight: { borderTopColor: Night.borderStrong },
  mark: { backgroundColor: Colors.goldSoft },
  markNight: { backgroundColor: '#e6c67f24' },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  rowTitle: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 16.5, lineHeight: 23 },
  number: { fontFamily: Fonts.medium, width: 32, color: Colors.goldInk, fontSize: 15, lineHeight: 21, fontVariant: ['lining-nums', 'tabular-nums'] },
  pages: { width: 56, color: Colors.textSecondary, fontSize: 14.5, lineHeight: 20, textAlign: 'right', fontVariant: ['lining-nums', 'tabular-nums'] },
  juz: { flexDirection: 'row', alignItems: 'stretch' },
  juzOpen: { flex: 1, paddingLeft: 14, paddingVertical: 10 },
  expand: { width: 56, alignItems: 'center', justifyContent: 'center' },
  inside: { gap: 8, paddingHorizontal: 14, paddingBottom: 16 },
  label: { fontFamily: Fonts.medium, color: Colors.textSecondary, fontSize: 14, lineHeight: 19, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: '#ffffff' },
  chipNight: { backgroundColor: Night.surface, borderColor: Night.borderStrong },
  chipOn: { backgroundColor: Colors.forest, borderColor: Colors.forest },
  chipText: { fontFamily: Fonts.medium, color: Colors.textPrimary, fontSize: 15, lineHeight: 20 },
  chipTextOn: { color: '#ffffff' },
  quarter: { flexBasis: '45%', flexGrow: 1 },
  download: { gap: 6, marginTop: 10, paddingTop: 18, borderTopWidth: 1, borderTopColor: Colors.border },
  downloadNight: { borderTopColor: Night.border },
  track: { height: 6, marginTop: 4, borderRadius: 3, overflow: 'hidden', backgroundColor: Colors.border },
  trackNight: { backgroundColor: Night.borderStrong },
  trackFill: { height: 6, borderRadius: 3, backgroundColor: Colors.gold },
  downloadButton: { minHeight: 50, justifyContent: 'center', marginTop: 8, paddingHorizontal: 12, borderRadius: Radius.md, backgroundColor: Colors.goldButton },
  downloadText: { fontFamily: Fonts.semibold, color: Colors.goldButtonText, fontSize: 16, lineHeight: 22, textAlign: 'center' },
});
