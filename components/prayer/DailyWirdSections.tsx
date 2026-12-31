import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Photo } from '@/components/ui/Photo';
import { Text } from '@/components/ui/Text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { WirdCounter, type WirdCounterInfo } from '@/components/prayer/WirdCounter';

import { Colors, Fonts, Night, Radius, Spacing, Typography } from '@/constants/theme';
import { getJuzEndPage, getJuzStartPage, getMushafTotalPages, getQuarterStartsInJuz } from '@/constants/mushafJuzPages';
import { formatCountdownSeconds } from '@/services/prayerService';
import { useAlert } from '@/template';

const AQSA_BG = require('@/assets/images/background/aqsa.jpg');

export type SunnahEntry = { act: string; detail: string; ref: string; icon: string };

const limit = { maxFontSizeMultiplier: 1.3 } as const;

const DAY_OF_YEAR = Math.floor(
  (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
);

type FYCardData = {
  id: string;
  icon: string;
  color: string;
  title: string;
  sub: string;
  route?: string;
  badge?: string;
  // prayerTab controls which chip is pre-selected when navigating to Adhkar tab
  prayerTab?: string;
  // true when the prayer window has passed but adhkar wasn't completed
  isOverdue?: boolean;
};

const PRAYER_ADHKAR_CARDS: Record<string, FYCardData> = {
  Fajr: {
    id: 'adhkar-fajr', icon: 'wb-twilight', color: Colors.primary,
    title: 'After Fajr Adhkar', sub: 'Wird al-Latif · Yaseen · Dua of Yaseen',
    route: '/(tabs)/duas', badge: 'After Fajr', prayerTab: 'after-fajr',
  },
  Dhuhr: {
    id: 'adhkar-dhuhr', icon: 'wb-sunny', color: Colors.primary,
    title: 'After Dhuhr Adhkar', sub: 'Tasbih · Salawat · Astaghfirullah',
    route: '/(tabs)/duas', badge: 'After Dhuhr', prayerTab: 'after-dhuhr',
  },
  Asr: {
    id: 'adhkar-asr', icon: 'wb-cloudy', color: Colors.primary,
    title: 'After Asr Adhkar', sub: 'Surah Al-Waqiah · Hizb ul Bahr',
    route: '/(tabs)/duas', badge: 'After Asr', prayerTab: 'after-asr',
  },
  Maghrib: {
    id: 'adhkar-maghrib', icon: 'bedtime', color: Colors.primary,
    title: 'After Maghrib Adhkar', sub: 'Evening duas & protection dhikr',
    route: '/(tabs)/duas', badge: 'After Maghrib', prayerTab: 'after-maghrib',
  },
  Isha: {
    id: 'adhkar-isha', icon: 'nightlight', color: Colors.primary,
    title: 'After Isha Adhkar', sub: "Night remembrance & du'a before sleep",
    route: '/(tabs)/duas', badge: 'After Isha', prayerTab: 'after-isha',
  },
};

const NON_PERSISTED_REMINDER_IDS = new Set(
  Object.values(PRAYER_ADHKAR_CARDS).map((card) => card.id)
);

// ── Pre-Fajr adhkar card content ─────────────────────────────────────────
const PRE_FAJR_CARD_DATA: FYCardData = {
  id: 'adhkar-pre-fajr',
  icon: 'brightness-3',
  color: '#1f6852',
  title: 'Pre-Fajr Adhkar',
  sub: 'Tahajjud · Witr · Istighfar · Last-third-of-night duas',
  route: '/(tabs)/duas',
  badge: 'Before Fajr',
};

// ── Tahajjud card — unlocks 2 hours before Fajr ─────────────────────────
const TAHAJJUD_CARD_DATA: FYCardData = {
  id: 'adhkar-tahajjud',
  icon: 'nights-stay',
  color: '#1f6852',
  title: 'Tahajjud Adhkar',
  sub: 'Night prayer duas · Witr · Istighfar · Last-third-of-night supplications',
  route: '/(tabs)/duas',
  badge: 'Tahajjud Time',
  prayerTab: 'before-fajr',
};

// ── Post-Jumu'ah adhkar card content ─────────────────────────────────────
const POST_JUMUAH_CARD_DATA: Omit<FYCardData, 'id'> = {
  icon: 'star',
  color: '#85601a',
  title: "Post-Jumu'ah Adhkar",
  sub: "Tasbih · Salawat · Du'a after Jumu'ah · 4 Sunnah Asr",
  route: '/(tabs)/duas',
  badge: "After Jumu'ah",
};

// ── 30-Juz Daily Quran Portions ────────────────────────────────────────
const QURAN_PORTIONS = [
  { juz: 1,  surahs: 'Al-Fatihah · Al-Baqarah 1–141',    pages: '1–21'    },
  { juz: 2,  surahs: 'Al-Baqarah 142–252',               pages: '22–41'   },
  { juz: 3,  surahs: 'Al-Baqarah 253 · Al-Imran 1–91',  pages: '42–61'   },
  { juz: 4,  surahs: 'Al-Imran 92–200 · An-Nisa 1–23',  pages: '62–81'   },
  { juz: 5,  surahs: 'An-Nisa 24–147',                  pages: '82–101'  },
  { juz: 6,  surahs: 'An-Nisa 148 · Al-Maidah 81',      pages: '102–121' },
  { juz: 7,  surahs: 'Al-Maidah 82–120 · Al-Anam 1–110',pages: '122–141' },
  { juz: 8,  surahs: 'Al-Anam 111–165 · Al-Araf 1–87',  pages: '142–161' },
  { juz: 9,  surahs: 'Al-Araf 88–206 · Al-Anfal 1–40',  pages: '162–181' },
  { juz: 10, surahs: 'Al-Anfal 41–75 · At-Tawbah 1–92', pages: '182–201' },
  { juz: 11, surahs: 'At-Tawbah 93–129 · Hud 1–5',      pages: '202–221' },
  { juz: 12, surahs: 'Hud 6–123 · Yusuf 1–52',          pages: '222–241' },
  { juz: 13, surahs: 'Yusuf 53–111 · Ibrahim 1–52',     pages: '242–261' },
  { juz: 14, surahs: 'Al-Hijr · An-Nahl 1–128',         pages: '262–281' },
  { juz: 15, surahs: 'Al-Isra · Al-Kahf 1–74',          pages: '282–301' },
  { juz: 16, surahs: 'Al-Kahf 75–110 · Ta-Ha 1–135',    pages: '302–321' },
  { juz: 17, surahs: 'Al-Anbiya · Al-Hajj 1–78',        pages: '322–341' },
  { juz: 18, surahs: 'Al-Muminun · Al-Furqan 1–20',     pages: '342–361' },
  { juz: 19, surahs: 'Al-Furqan 21–77 · An-Naml 1–55',  pages: '362–381' },
  { juz: 20, surahs: 'An-Naml 56–93 · Al-Ankabut 1–44', pages: '382–401' },
  { juz: 21, surahs: 'Al-Ankabut 45 · Al-Ahzab 1–30',   pages: '402–421' },
  { juz: 22, surahs: 'Al-Ahzab 31–73 · Ya-Sin 1–27',    pages: '422–441' },
  { juz: 23, surahs: 'Ya-Sin 28–83 · Az-Zumar 1–31',    pages: '442–461' },
  { juz: 24, surahs: 'Az-Zumar 32–75 · Fussilat 1–46',  pages: '462–481' },
  { juz: 25, surahs: 'Fussilat 47–54 · Al-Jathiyah',    pages: '482–501' },
  { juz: 26, surahs: 'Al-Ahqaf · Ad-Dhariyat 1–30',     pages: '502–521' },
  { juz: 27, surahs: 'Ad-Dhariyat 31–60 · Al-Hadid',    pages: '522–541' },
  { juz: 28, surahs: 'Al-Mujadila · At-Tahrim',         pages: '542–561' },
  { juz: 29, surahs: 'Al-Mulk · Al-Mursalat',           pages: '562–581' },
  { juz: 30, surahs: 'An-Naba · An-Nas',                pages: '582–604' },
];

// ── Durood Levels ────────────────────────────────────────────────────────
// ── Quran Reading Levels ────────────────────────────────────────────────
const QURAN_READ_LEVELS = [
  { level: 1, label: 'Ayahs', desc: '3–5 Ayahs' },
  { level: 2, label: '1 Page', desc: '~1 Page' },
  { level: 3, label: '½ Juz', desc: '~10 Pages' },
  { level: 4, label: 'Full Juz', desc: '~20 Pgs' },
];

const PENDING_OPEN_KEY = 'quran_pending_open_v1';
const QURAN_RESUME_PAGE_KEY = 'quran_resume_page_v1';
const QURAN_RESUME_PAGE_15LINE_KEY = 'quran_resume_page_15line_v1';
const QURAN_RESUME_PAGE_16LINE_KEY = 'quran_resume_page_16line_v1';
const QURAN_HALF_JUZ_STATE_KEY = 'quran_half_juz_state_v1';
const QURAN_LAST_VALID_HIJRI_DAY_KEY = 'quran_last_valid_hijri_day_v1';
const QURAN_FULL_JUZ_PROGRESS_KEY = 'quran_full_juz_progress_v1';
const QURAN_CATCHUP_UI_STATE_KEY = 'quran_catchup_ui_state_v1';
const QURAN_MUSHAF_LAYOUT_KEY = 'quran_mushaf_layout_v1';
const QURAN_CANONICAL_RESUME_PAGE_KEY = 'quran_canonical_resume_page_v1';

type HalfJuzState = {
  dayKey: string;
  juz: number;
  half: 'first' | 'second';
};

type FullJuzProgressState = {
  lastCompletedHijriDay: number;
  handledMissedDays: number[];
  skippedMissedDays: number[];
};

type CatchupUiState = {
  dateKey: string;
  extraReminderUsed: boolean;
};

type MushafLayout = '15line' | '16line';
const CANONICAL_LAYOUT: MushafLayout = '15line';

// ── Surah first mushaf page — used to find which chapter contains a given page ──
const SURAH_START_PAGE: Record<number, number> = {
  1:1,   2:2,   3:50,  4:77,  5:106, 6:128, 7:151, 8:177, 9:187,
  10:208,11:221,12:235,13:249,14:255,15:262,16:267,17:282,18:293,
  19:305,20:312,21:322,22:333,23:342,24:350,25:359,26:367,27:377,
  28:385,29:396,30:404,31:411,32:415,33:418,34:428,35:434,36:440,
  37:446,38:453,39:458,40:467,41:477,42:483,43:489,44:496,45:499,
  46:502,47:507,48:511,49:515,50:518,51:520,52:523,53:526,54:528,
  55:531,56:534,57:537,58:542,59:545,60:549,61:551,62:553,63:554,
  64:556,65:558,66:560,67:562,68:564,69:566,70:568,71:570,72:572,
  73:574,74:575,75:577,76:578,77:580,78:582,79:583,80:585,81:586,
  82:587,83:587,84:589,85:590,86:591,87:591,88:592,89:593,90:594,
  91:595,92:595,93:596,94:596,95:597,96:597,97:598,98:598,99:599,
  100:599,101:600,102:600,103:601,104:601,105:601,106:602,107:602,
  108:602,109:603,110:603,111:603,112:604,113:604,114:604,
};

/** Returns the chapter (1–114) whose pages contain the given mushaf page */
function chapterForMushaPage(targetPage: number): number {
  let best = 1;
  for (let s = 1; s <= 114; s++) {
    if ((SURAH_START_PAGE[s] ?? 999) <= targetPage) best = s;
    else break;
  }
  return best;
}

function clampMushafPage(page: number, layout: MushafLayout): number {
  const totalPages = getMushafTotalPages(layout);
  const rounded = Math.round(page);
  return Math.max(1, Math.min(totalPages, Number.isFinite(rounded) ? rounded : 1));
}

function getJuzForMushafPage(layout: MushafLayout, page: number): number {
  const safePage = clampMushafPage(page, layout);
  for (let juz = 30; juz >= 1; juz--) {
    if (safePage >= getJuzStartPage(layout, juz)) return juz;
  }
  return 1;
}

function mapPageAcrossLayouts(page: number, fromLayout: MushafLayout, toLayout: MushafLayout): number {
  const safePage = clampMushafPage(page, fromLayout);
  if (fromLayout === toLayout) return safePage;

  const fromJuz = getJuzForMushafPage(fromLayout, safePage);
  const fromStart = getJuzStartPage(fromLayout, fromJuz);
  const fromEnd = getJuzEndPage(fromLayout, fromJuz);
  const fromSpan = Math.max(1, fromEnd - fromStart);
  const ratio = (safePage - fromStart) / fromSpan;

  const toStart = getJuzStartPage(toLayout, fromJuz);
  const toEnd = getJuzEndPage(toLayout, fromJuz);
  const toSpan = Math.max(1, toEnd - toStart);

  return clampMushafPage(toStart + (ratio * toSpan), toLayout);
}

function chapterForLayoutPage(targetPage: number, layout: MushafLayout): number {
  const canonicalPage = layout === CANONICAL_LAYOUT
    ? clampMushafPage(targetPage, layout)
    : mapPageAcrossLayouts(targetPage, layout, CANONICAL_LAYOUT);
  return chapterForMushaPage(canonicalPage);
}

function getLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getEpochDayLocal(date: Date): number {
  const localMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(localMidnight.getTime() / 86400000);
}

function parseStoredMushafPage(value: string | null, layout: MushafLayout): number | null {
  const parsed = value ? parseInt(value, 10) : NaN;
  const totalPages = getMushafTotalPages(layout);
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= totalPages) return parsed;
  return null;
}

function getFallbackResumePage(layout: MushafLayout, date: Date): number {
  const seed = getEpochDayLocal(date);
  const totalPages = getMushafTotalPages(layout);
  if (layout === '16line') {
    return ((seed * 197 + 43) % totalPages) + 1;
  }
  return ((seed * 113 + 17) % totalPages) + 1;
}

function getDailyRandomAyahSelection(date: Date, layout: MushafLayout): { page: number; surah: number; ayahTarget: number } {
  const daySeed = getEpochDayLocal(date);
  const canonicalTotalPages = getMushafTotalPages(CANONICAL_LAYOUT);
  const canonicalPage = ((daySeed * 313 + 97) % canonicalTotalPages) + 1;
  const page = mapPageAcrossLayouts(canonicalPage, CANONICAL_LAYOUT, layout);
  const ayahTarget = ((daySeed * 17 + 11) % 5) + 3; // 3..7 ayahs
  return { page, surah: chapterForLayoutPage(page, layout), ayahTarget };
}

// ── Daily Quran Portion Card (with 4 levels + open-in-app) ───────────────
function QuranPortionCard({
  nightMode, todayKey, dismissed, onDismiss, hijriDay, hijriMonthName,
}: {
  nightMode: boolean;
  todayKey: string;
  dismissed: Set<string>;
  onDismiss: (id: string) => void;
  hijriDay: number; // Hijri day of month (1-30) — drives Full Juz for monthly completion
  hijriMonthName?: string;
}) {
  const id = `quran-portion-${todayKey}`;
  const levelKey = 'quran_read_level_persist';
  const { showAlert } = useAlert();

  const [levelIdx, setLevelIdx] = useState<number | null>(null); // null = unselected on first open
  const [levelLoaded, setLevelLoaded] = useState(false);
  const [resolvedHijriDay, setResolvedHijriDay] = useState(() => {
    const validHijri = Number.isFinite(hijriDay) && hijriDay >= 1 && hijriDay <= 30;
    return validHijri ? hijriDay : 1;
  });
  const [canonicalResumePage, setCanonicalResumePage] = useState<number | null>(null);
  const [halfJuzState, setHalfJuzState] = useState<HalfJuzState | null>(null);
  const [fullJuzProgress, setFullJuzProgress] = useState<FullJuzProgressState>({
    lastCompletedHijriDay: 0,
    handledMissedDays: [],
    skippedMissedDays: [],
  });
  const [showCatchupBanner, setShowCatchupBanner] = useState(false);
  const [activeCatchupJuzDay, setActiveCatchupJuzDay] = useState<number | null>(null);
  const [pendingMissedDays, setPendingMissedDays] = useState<number[]>([]);
  const [extraReminderUsed, setExtraReminderUsed] = useState(false);
  const [mushafLayout, setMushafLayout] = useState<MushafLayout>('15line');
  const launchCatchupShownRef = useRef(false);
  const autoHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const extraReminderTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();
  const todayDateKey = getLocalDateKey(new Date());
  const fallbackCanonicalResumePage = getFallbackResumePage(CANONICAL_LAYOUT, new Date());
  const effectiveCanonicalResumePage = canonicalResumePage ?? fallbackCanonicalResumePage;
  const currentLayoutResumePage = mapPageAcrossLayouts(effectiveCanonicalResumePage, CANONICAL_LAYOUT, mushafLayout);
  const ayahSelection = getDailyRandomAyahSelection(new Date(), mushafLayout);
  const isRamadan = /(ramadan|رمضان)/i.test(hijriMonthName ?? '');

  const openQuranAtPage = useCallback((targetPage: number, targetEndPage?: number) => {
    const safeStartPage = clampMushafPage(targetPage, mushafLayout);
    const safeEndPage = Math.max(
      safeStartPage,
      clampMushafPage(targetEndPage ?? targetPage, mushafLayout)
    );
    // Quran reader consumes page indices, while this card stores display pages.
    const readerPageOffset = mushafLayout === '16line' ? 2 : 1;
    const readerStartPage = Math.max(0, safeStartPage - readerPageOffset);
    const readerEndPage = Math.max(readerStartPage, safeEndPage - readerPageOffset);
    const chapterId = chapterForLayoutPage(safeStartPage, mushafLayout);
    AsyncStorage.setItem(PENDING_OPEN_KEY, `${chapterId}|${safeStartPage}`).catch(() => {});
    AsyncStorage.setItem(QURAN_MUSHAF_LAYOUT_KEY, mushafLayout).catch(() => {});
    router.push({
      pathname: '/quran-reader',
      params: {
        startPage: String(readerStartPage),
        endPage: String(readerEndPage),
        mushaf: mushafLayout,
      },
    } as any);
  }, [mushafLayout, router]);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(levelKey),
      AsyncStorage.getItem(QURAN_CANONICAL_RESUME_PAGE_KEY),
      AsyncStorage.getItem(QURAN_RESUME_PAGE_15LINE_KEY),
      AsyncStorage.getItem(QURAN_RESUME_PAGE_16LINE_KEY),
      AsyncStorage.getItem(QURAN_RESUME_PAGE_KEY),
      AsyncStorage.getItem(QURAN_HALF_JUZ_STATE_KEY),
      AsyncStorage.getItem(QURAN_LAST_VALID_HIJRI_DAY_KEY),
      AsyncStorage.getItem(QURAN_FULL_JUZ_PROGRESS_KEY),
      AsyncStorage.getItem(QURAN_CATCHUP_UI_STATE_KEY),
      AsyncStorage.getItem(QURAN_MUSHAF_LAYOUT_KEY),
    ]).then(([
      storedLevel,
      storedCanonicalPage,
      storedPage15,
      storedPage16,
      legacyStoredPage,
      storedHalfState,
      storedValidHijriDay,
      storedProgress,
      storedCatchupUi,
      storedMushafLayout,
    ]) => {
      if (storedLevel !== null) {
        const parsedLevel = parseInt(storedLevel, 10);
        if (Number.isFinite(parsedLevel) && parsedLevel >= 0 && parsedLevel <= 3) {
          setLevelIdx(parsedLevel);
        }
      }
      if (storedMushafLayout === '15line' || storedMushafLayout === '16line') {
        setMushafLayout(storedMushafLayout);
      }

      const parsedCanonical = parseStoredMushafPage(storedCanonicalPage, CANONICAL_LAYOUT);
      const legacy = parseStoredMushafPage(legacyStoredPage, '15line');
      const parsed15 = parseStoredMushafPage(storedPage15, '15line') ?? legacy;
      const parsed16 = parseStoredMushafPage(storedPage16, '16line');
      const nextCanonical = parsedCanonical
        ?? parsed15
        ?? (parsed16 ? mapPageAcrossLayouts(parsed16, '16line', CANONICAL_LAYOUT) : null)
        ?? fallbackCanonicalResumePage;

      setCanonicalResumePage(nextCanonical);
      if (!parsedCanonical) {
        AsyncStorage.setItem(QURAN_CANONICAL_RESUME_PAGE_KEY, String(nextCanonical)).catch(() => {});
      }

      const mapped15 = mapPageAcrossLayouts(nextCanonical, CANONICAL_LAYOUT, '15line');
      const mapped16 = mapPageAcrossLayouts(nextCanonical, CANONICAL_LAYOUT, '16line');
      AsyncStorage.setItem(QURAN_RESUME_PAGE_15LINE_KEY, String(mapped15)).catch(() => {});
      AsyncStorage.setItem(QURAN_RESUME_PAGE_16LINE_KEY, String(mapped16)).catch(() => {});
      AsyncStorage.setItem(QURAN_RESUME_PAGE_KEY, String(mapped15)).catch(() => {});

      const incomingHijriValid = Number.isFinite(hijriDay) && hijriDay >= 1 && hijriDay <= 30;
      const persistedHijri = storedValidHijriDay ? parseInt(storedValidHijriDay, 10) : NaN;
      const persistedHijriValid = Number.isFinite(persistedHijri) && persistedHijri >= 1 && persistedHijri <= 30;
      const fallbackHijri = ((DAY_OF_YEAR - 1) % 30) + 1;
      const effectiveHijriDay = incomingHijriValid
        ? hijriDay
        : persistedHijriValid
          ? persistedHijri
          : fallbackHijri;

      setResolvedHijriDay(effectiveHijriDay);
      if (incomingHijriValid) {
        AsyncStorage.setItem(QURAN_LAST_VALID_HIJRI_DAY_KEY, String(hijriDay)).catch(() => {});
      }

      let parsedHalfState: HalfJuzState | null = null;
      if (storedHalfState) {
        try {
          const decoded = JSON.parse(storedHalfState) as HalfJuzState;
          const validHalf = decoded.half === 'first' || decoded.half === 'second';
          const validJuz = Number.isFinite(decoded.juz) && decoded.juz >= 1 && decoded.juz <= 30;
          if (decoded.dayKey && validHalf && validJuz) parsedHalfState = decoded;
        } catch {}
      }

      const seedJuz = ((DAY_OF_YEAR - 1) % 30) + 1;
      let nextHalfState: HalfJuzState;
      if (!parsedHalfState) {
        nextHalfState = { dayKey: todayDateKey, juz: seedJuz, half: 'first' };
      } else if (parsedHalfState.dayKey === todayDateKey) {
        nextHalfState = parsedHalfState;
      } else if (parsedHalfState.half === 'first') {
        nextHalfState = { dayKey: todayDateKey, juz: parsedHalfState.juz, half: 'second' };
      } else {
        nextHalfState = {
          dayKey: todayDateKey,
          juz: parsedHalfState.juz >= 30 ? 1 : parsedHalfState.juz + 1,
          half: 'first',
        };
      }
      setHalfJuzState(nextHalfState);
      if (!parsedHalfState || parsedHalfState.dayKey !== nextHalfState.dayKey || parsedHalfState.half !== nextHalfState.half || parsedHalfState.juz !== nextHalfState.juz) {
        AsyncStorage.setItem(QURAN_HALF_JUZ_STATE_KEY, JSON.stringify(nextHalfState)).catch(() => {});
      }

      let progressState: FullJuzProgressState = {
        lastCompletedHijriDay: 0,
        handledMissedDays: [],
        skippedMissedDays: [],
      };
      if (storedProgress) {
        try {
          const decoded = JSON.parse(storedProgress) as FullJuzProgressState;
          if (Number.isFinite(decoded.lastCompletedHijriDay)) {
            progressState = {
              lastCompletedHijriDay: Math.max(0, Math.min(30, decoded.lastCompletedHijriDay)),
              handledMissedDays: Array.isArray(decoded.handledMissedDays)
                ? decoded.handledMissedDays.filter((d) => Number.isFinite(d) && d >= 1 && d <= 30)
                : [],
              skippedMissedDays: Array.isArray(decoded.skippedMissedDays)
                ? decoded.skippedMissedDays.filter((d) => Number.isFinite(d) && d >= 1 && d <= 30)
                : [],
            };
          }
        } catch {}
      }
      if (effectiveHijriDay === 1) {
        progressState = { lastCompletedHijriDay: 0, handledMissedDays: [], skippedMissedDays: [] };
        AsyncStorage.setItem(QURAN_FULL_JUZ_PROGRESS_KEY, JSON.stringify(progressState)).catch(() => {});
      }
      setFullJuzProgress(progressState);

      const defaultCatchupUi: CatchupUiState = { dateKey: todayDateKey, extraReminderUsed: false };
      if (storedCatchupUi) {
        try {
          const decoded = JSON.parse(storedCatchupUi) as CatchupUiState;
          if (decoded.dateKey === todayDateKey) {
            setExtraReminderUsed(!!decoded.extraReminderUsed);
          } else {
            AsyncStorage.setItem(QURAN_CATCHUP_UI_STATE_KEY, JSON.stringify(defaultCatchupUi)).catch(() => {});
            setExtraReminderUsed(false);
          }
        } catch {
          AsyncStorage.setItem(QURAN_CATCHUP_UI_STATE_KEY, JSON.stringify(defaultCatchupUi)).catch(() => {});
          setExtraReminderUsed(false);
        }
      } else {
        AsyncStorage.setItem(QURAN_CATCHUP_UI_STATE_KEY, JSON.stringify(defaultCatchupUi)).catch(() => {});
        setExtraReminderUsed(false);
      }

      setLevelLoaded(true);
    }).catch(() => setLevelLoaded(true));
  }, [hijriDay, todayDateKey, fallbackCanonicalResumePage]);

  const derivePendingMissedDays = useCallback((progress: FullJuzProgressState, todayHijriDay: number) => {
    const handled = new Set(progress.handledMissedDays);
    const pending: number[] = [];
    for (let d = progress.lastCompletedHijriDay + 1; d < todayHijriDay; d++) {
      if (d >= 1 && d <= 30 && !handled.has(d)) pending.push(d);
    }
    return pending;
  }, []);

  const persistCatchupUiState = useCallback((nextExtraReminderUsed: boolean) => {
    const state: CatchupUiState = { dateKey: todayDateKey, extraReminderUsed: nextExtraReminderUsed };
    AsyncStorage.setItem(QURAN_CATCHUP_UI_STATE_KEY, JSON.stringify(state)).catch(() => {});
  }, [todayDateKey]);

  const setFullJuzProgressAndPersist = useCallback((next: FullJuzProgressState) => {
    setFullJuzProgress(next);
    AsyncStorage.setItem(QURAN_FULL_JUZ_PROGRESS_KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!levelLoaded) return;
    const pending = derivePendingMissedDays(fullJuzProgress, resolvedHijriDay);
    setPendingMissedDays(pending);
  }, [levelLoaded, fullJuzProgress, resolvedHijriDay, derivePendingMissedDays]);

  useEffect(() => {
    launchCatchupShownRef.current = false;
  }, [todayDateKey]);

  useEffect(() => {
    if (!levelLoaded || levelIdx !== 3 || launchCatchupShownRef.current) return;
    if (pendingMissedDays.length === 0) return;
    setShowCatchupBanner(true);
    launchCatchupShownRef.current = true;
  }, [levelLoaded, levelIdx, pendingMissedDays.length, todayDateKey]);

  useEffect(() => {
    if (!showCatchupBanner) {
      if (autoHideTimerRef.current) {
        clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
      return;
    }
    autoHideTimerRef.current = setTimeout(() => {
      setShowCatchupBanner(false);
    }, 9000);
    return () => {
      if (autoHideTimerRef.current) {
        clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
    };
  }, [showCatchupBanner]);

  useEffect(() => {
    return () => {
      if (extraReminderTimerRef.current) {
        clearTimeout(extraReminderTimerRef.current);
        extraReminderTimerRef.current = null;
      }
      if (autoHideTimerRef.current) {
        clearTimeout(autoHideTimerRef.current);
        autoHideTimerRef.current = null;
      }
    };
  }, []);

  const switchLevel = (i: number) => {
    if (i !== levelIdx) {
      launchCatchupShownRef.current = false;
      if (i !== 3) setShowCatchupBanner(false);
    }
    setLevelIdx(i);
    AsyncStorage.setItem(levelKey, String(i)).catch(() => {});
  };

  const switchMushafLayout = (layout: MushafLayout) => {
    setMushafLayout(layout);
    AsyncStorage.setItem(QURAN_MUSHAF_LAYOUT_KEY, layout).catch(() => {});
  };


  if (!levelLoaded) return null;
  // Keep Quran card visible on web to avoid stale dismissal state hiding it.
  if (Platform.OS !== 'web' && dismissed.has(id)) return null;

  const persistCanonicalResumePage = (nextCanonicalPage: number) => {
    const safeCanonicalPage = clampMushafPage(nextCanonicalPage, CANONICAL_LAYOUT);
    setCanonicalResumePage(safeCanonicalPage);
    AsyncStorage.setItem(QURAN_CANONICAL_RESUME_PAGE_KEY, String(safeCanonicalPage)).catch(() => {});

    const mapped15 = mapPageAcrossLayouts(safeCanonicalPage, CANONICAL_LAYOUT, '15line');
    const mapped16 = mapPageAcrossLayouts(safeCanonicalPage, CANONICAL_LAYOUT, '16line');
    AsyncStorage.setItem(QURAN_RESUME_PAGE_15LINE_KEY, String(mapped15)).catch(() => {});
    AsyncStorage.setItem(QURAN_RESUME_PAGE_16LINE_KEY, String(mapped16)).catch(() => {});
    // Keep legacy key updated for backward compatibility with older app builds.
    AsyncStorage.setItem(QURAN_RESUME_PAGE_KEY, String(mapped15)).catch(() => {});
  };

  const advanceResumePage = (layout: MushafLayout = mushafLayout) => {
    const currentPage = mapPageAcrossLayouts(effectiveCanonicalResumePage, CANONICAL_LAYOUT, layout);
    const maxPage = getMushafTotalPages(layout);
    const nextPage = currentPage >= maxPage ? 1 : currentPage + 1;
    const nextCanonicalPage = mapPageAcrossLayouts(nextPage, layout, CANONICAL_LAYOUT);
    persistCanonicalResumePage(nextCanonicalPage);
  };

  const resolveQuranOpenTarget = (catchupJuzDay?: number): { page: number; chapter: number; endPage: number } => {
    if (levelIdx === 0) {
      const page = ayahSelection.page;
      return {
        page,
        chapter: chapterForLayoutPage(page, mushafLayout),
        endPage: page,
      };
    }

    if (levelIdx === 1) {
      const page = currentLayoutResumePage;
      return {
        page,
        chapter: chapterForLayoutPage(page, mushafLayout),
        endPage: page,
      };
    }

    if (levelIdx === 2) {
      const juzNum = halfJuzState?.juz ?? (((DAY_OF_YEAR - 1) % 30) + 1);
      const isFirstHalf = (halfJuzState?.half ?? 'first') === 'first';
      const startPg = getJuzStartPage(mushafLayout, juzNum);
      const endPg = getJuzEndPage(mushafLayout, juzNum);
      const quarterStarts = getQuarterStartsInJuz(mushafLayout, juzNum);
      const thirdQuarterStart = quarterStarts.find((item) => item.quarter === 3)?.page
        ?? Math.round((startPg + endPg) / 2);
      const firstHalfEndPage = Math.max(startPg, thirdQuarterStart - 1);
      const page = isFirstHalf ? startPg : thirdQuarterStart;

      return {
        page,
        chapter: chapterForLayoutPage(page, mushafLayout),
        endPage: isFirstHalf ? firstHalfEndPage : endPg,
      };
    }

    const juzNum = Math.max(1, Math.min(30, catchupJuzDay ?? resolvedHijriDay));
    const page = getJuzStartPage(mushafLayout, juzNum);
    return {
      page,
      chapter: chapterForLayoutPage(page, mushafLayout),
      endPage: getJuzEndPage(mushafLayout, juzNum),
    };
  };

  const normalizeDays = (days: number[]) => Array.from(new Set(days.filter((d) => d >= 1 && d <= 30))).sort((a, b) => a - b);

  const buildNextFullJuzProgress = (targetDay: number, markSkipped: boolean): FullJuzProgressState => {
    const handled = new Set(fullJuzProgress.handledMissedDays);
    const skipped = new Set(fullJuzProgress.skippedMissedDays);

    handled.add(targetDay);
    if (markSkipped) skipped.add(targetDay);
    else skipped.delete(targetDay);

    let lastCompleted = fullJuzProgress.lastCompletedHijriDay;
    while (lastCompleted < 30 && handled.has(lastCompleted + 1)) {
      lastCompleted += 1;
      handled.delete(lastCompleted);
      skipped.delete(lastCompleted);
    }

    return {
      lastCompletedHijriDay: lastCompleted,
      handledMissedDays: normalizeDays(Array.from(handled)),
      skippedMissedDays: normalizeDays(Array.from(skipped)),
    };
  };

  const queueOneExtraReminderIfAllowed = (nextProgress: FullJuzProgressState) => {
    if (extraReminderUsed) return;
    const stillPending = derivePendingMissedDays(nextProgress, resolvedHijriDay);
    if (stillPending.length === 0) return;

    setExtraReminderUsed(true);
    persistCatchupUiState(true);
    if (extraReminderTimerRef.current) clearTimeout(extraReminderTimerRef.current);
    extraReminderTimerRef.current = setTimeout(() => {
      if (levelIdx === 3) setShowCatchupBanner(true);
    }, 20000);
  };

  const openInQuran = () => {
    setShowCatchupBanner(false);
    setActiveCatchupJuzDay(null);
    const target = resolveQuranOpenTarget();
    openQuranAtPage(target.page, target.endPage);
  };

  const handleMarkAsRead = () => {
    if (levelIdx === 1) {
      advanceResumePage(mushafLayout);
      onDismiss(id);
      return;
    }
    if (levelIdx === 3) {
      const targetDay = activeCatchupJuzDay ?? resolvedHijriDay;
      const nextProgress = buildNextFullJuzProgress(targetDay, false);
      setFullJuzProgressAndPersist(nextProgress);
      setActiveCatchupJuzDay(null);
      const stillPending = derivePendingMissedDays(nextProgress, resolvedHijriDay);
      setShowCatchupBanner(stillPending.length > 0);
      return;
    }

    onDismiss(id);
  };

  const handleOpenCatchupConfirmation = () => {
    const targetDay = pendingMissedDays[0];
    if (!targetDay) return;

    const promptTitle = 'Continue from missed Juz';
    const promptBody = isRamadan
      ? `In this blessed month, you can continue with Juz ${targetDay} now.`
      : `You can continue with Juz ${targetDay} now.`;

    showAlert(promptTitle, promptBody, [
      {
        text: 'Yes, catch up now',
        onPress: () => {
          setShowCatchupBanner(false);
          setActiveCatchupJuzDay(targetDay);
          const target = resolveQuranOpenTarget(targetDay);
          openQuranAtPage(target.page, target.endPage);
        },
      },
      { text: 'Cancel', style: 'cancel', onPress: () => {} },
    ]);
  };

  const handleSkipCatchup = () => {
    const targetDay = pendingMissedDays[0];
    if (!targetDay) return;

    const nextProgress = buildNextFullJuzProgress(targetDay, true);
    setFullJuzProgressAndPersist(nextProgress);
    setShowCatchupBanner(false);
    queueOneExtraReminderIfAllowed(nextProgress);
  };

  const nextMissedJuz = pendingMissedDays[0] ?? null;
  const shouldRenderCatchupBanner = levelIdx === 3 && pendingMissedDays.length > 0;

  // ── Pick content based on level ────────────────────────────────────────
  let badge = '';
  let titleLine = '';
  let ayahLine = '';
  let subLine = '';

  if (levelIdx === null) {
    titleLine = 'Choose your reading level';
    subLine   = 'Select how much Quran you want to read each day';
  } else if (levelIdx === 0) {
    // Level 1: random page + explicit ayah amount target
    badge     = `${ayahSelection.ayahTarget} Ayahs`;
    titleLine = `Surah ${ayahSelection.surah} · Page ${ayahSelection.page}`;
    ayahLine  = `Read ${ayahSelection.ayahTarget} ayahs today`;
    subLine   = 'Daily random selection from the full Quran';
  } else if (levelIdx === 1) {
    // Level 2: 1 Page — use official Juz page boundaries
    const page = currentLayoutResumePage;
    let juzForPage = 1;
    for (let j = 30; j >= 1; j--) {
      if (page >= getJuzStartPage(mushafLayout, j)) {
        juzForPage = j;
        break;
      }
    }
    badge     = '~1 Page';
    titleLine = `Mushaf Page ${page}`;
    subLine   = `Juz ${juzForPage}`;
  } else if (levelIdx === 2) {
    // Level 3: Half Juz with persisted split progression
    const juzNum = halfJuzState?.juz ?? (((DAY_OF_YEAR - 1) % 30) + 1);
    const portion = QURAN_PORTIONS[juzNum - 1];
    const half = (halfJuzState?.half ?? 'first') === 'first' ? 'First half' : 'Second half';
    badge     = 'Half Juz';
    titleLine = `Juz ${portion.juz} — ${half}`;
    subLine   = portion.surahs;
  } else {
    // Level 4: Full Juz — Hijri day maps to Juz number for monthly Quran completion
    const juzNum  = Math.max(1, Math.min(30, resolvedHijriDay));
    const portion = QURAN_PORTIONS[juzNum - 1];
    const startPg = getJuzStartPage(mushafLayout, juzNum);
    badge     = `Juz ${juzNum}`;
    titleLine = `Juz ${juzNum}`;
    ayahLine  = `Day ${resolvedHijriDay} of month · p. ${startPg}`;
    subLine   = portion.surahs;
  }

  const choice = (key: string, label: string, selected: boolean, onPress: () => void) => (
    <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={[styles.segment, selected && styles.segmentOn]}>
      <Text maxFontSizeMultiplier={1.15} style={[styles.segmentText, selected && styles.segmentTextOn]}>{label}</Text>
    </Pressable>
  );

  return (
    <Photo imageStyle={styles.quranImage} source={AQSA_BG} style={styles.quran}>
      <View style={styles.quranShade}>
        <View style={styles.quranTop}>
          <View style={styles.fill}>
            {levelIdx !== null && badge ? <Text {...limit} style={styles.quranBadge}>{`Today · ${badge}`}</Text> : null}
            <Text {...limit} style={styles.quranTitle}>{titleLine}</Text>
            {ayahLine ? <Text {...limit} style={styles.quranAyahs}>{ayahLine}</Text> : null}
            {subLine ? <Text {...limit} style={styles.quranSub}>{subLine}</Text> : null}
          </View>
        </View>

        {levelIdx !== null ? (
          <View style={styles.buttons}>
            <Pressable accessibilityRole="button" onPress={openInQuran} style={({ pressed }) => [styles.button, styles.buttonMain, pressed && styles.pressed]}>
              <Text {...limit} style={[styles.buttonText, styles.buttonTextMain]}>Read in app</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={handleMarkAsRead} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text {...limit} style={styles.buttonText}>Mark as read</Text>
            </Pressable>
          </View>
        ) : null}

        {shouldRenderCatchupBanner && nextMissedJuz ? (
          <View style={styles.catchup}>
            <Text {...limit} style={styles.catchupTitle}>
              {isRamadan ? 'A gentle Ramadan reminder' : "A gentle reminder for yesterday's Juz"}
            </Text>
            <Text {...limit} style={styles.catchupBody}>
              {`${isRamadan
                ? `In this blessed month, you can continue with Juz ${nextMissedJuz} now.`
                : `You can continue with Juz ${nextMissedJuz} now.`} (${pendingMissedDays.length} missed)`}
            </Text>
            <View style={styles.buttons}>
              <Pressable accessibilityRole="button" onPress={handleOpenCatchupConfirmation} style={({ pressed }) => [styles.button, styles.buttonMain, pressed && styles.pressed]}>
                <Text {...limit} style={[styles.buttonText, styles.buttonTextMain]}>Catch up</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={handleSkipCatchup} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
                <Text {...limit} style={styles.buttonText}>Skip</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.choice}>
          <Text {...limit} style={styles.choiceLabel}>Recitation target</Text>
          <View style={styles.segments}>{QURAN_READ_LEVELS.map((level, i) => choice(level.label, level.label, i === levelIdx, () => switchLevel(i)))}</View>
        </View>
        <View style={styles.choice}>
          <Text {...limit} style={styles.choiceLabel}>Mushaf style</Text>
          <View style={styles.segments}>
            {(['15line', '16line'] as MushafLayout[]).map((layout) => (
              choice(layout, layout === '16line' ? '16 line Quran' : '15 line Quran', mushafLayout === layout, () => switchMushafLayout(layout))
            ))}
          </View>
        </View>
      </View>
    </Photo>
  );
}

// ── Next Adhkar Countdown Card ──────────────────────────────────────────
const PRAYER_ADHKAR_META: Record<string, { icon: string; color: string; title: string; sub: string; badge: string; prayerTab: string }> = {
  Tahajjud:{ icon: 'nights-stay', color: '#1f6852', title: 'Tahajjud Adhkar', sub: 'Night prayer · Witr · Istighfar · Last-third duas', badge: 'Before Fajr',   prayerTab: 'before-fajr'   },
  Fajr:    { icon: 'wb-twilight', color: '#1f6852', title: 'After Fajr Adhkar',    sub: 'Wird al-Latif · Yaseen · Dua',         badge: 'After Fajr',    prayerTab: 'after-fajr'    },
  Dhuhr:   { icon: 'wb-sunny',    color: '#1f6852', title: 'After Dhuhr Adhkar',   sub: 'Tasbih · Salawat · Astaghfirullah',    badge: 'After Dhuhr',   prayerTab: 'after-dhuhr'   },
  Asr:     { icon: 'wb-cloudy',   color: '#1f6852', title: 'After Asr Adhkar',     sub: 'Al-Waqiah · Hizb ul Bahr',             badge: 'After Asr',     prayerTab: 'after-asr'     },
  Maghrib: { icon: 'bedtime',     color: '#1f6852', title: 'After Maghrib Adhkar', sub: 'Evening duas & protection dhikr',      badge: 'After Maghrib', prayerTab: 'after-maghrib' },
  Isha:    { icon: 'nightlight',  color: '#1f6852', title: 'After Isha Adhkar',    sub: "Night remembrance & du'a before sleep", badge: 'After Isha',    prayerTab: 'after-isha'    },
};

function NextAdhkarCountdownCard({
  nightMode, prayers, currentTime, onOpen,
}: {
  nightMode: boolean;
  prayers: { name: string; timeDate: Date }[];
  currentTime: Date;
  onOpen: (prayerTab: string) => void;
}) {
  const { showAlert } = useAlert();

  // Build augmented prayer list including Tahajjud (2h before Fajr)
  const fajrEntry = prayers.find(pr => pr.name === 'Fajr');
  const tahajjudTime = fajrEntry
    ? new Date(fajrEntry.timeDate.getTime() - 2 * 60 * 60 * 1000)
    : null;

  // Order: Tahajjud → Fajr → Dhuhr → Asr → Maghrib → Isha
  const PRAYER_ORDER = ['Tahajjud', 'Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  // Augmented list with Tahajjud virtual entry
  const augmented: { name: string; timeDate: Date }[] = [
    ...(tahajjudTime ? [{ name: 'Tahajjud', timeDate: tahajjudTime }] : []),
    ...prayers,
  ];

  // Find the next upcoming prayer adhkar (not yet passed)
  let nextPrayer = PRAYER_ORDER.reduce<{ name: string; timeDate: Date } | null>((found, name) => {
    if (found) return found;
    const p = augmented.find(pr => pr.name === name);
    if (p && p.timeDate > currentTime) return p;
    return null;
  }, null);

  // Wrap: after Isha show tomorrow's Tahajjud (fajrTime - 2h + 1 day)
  if (!nextPrayer) {
    if (tahajjudTime) {
      const tomorrowTahajjud = new Date(tahajjudTime);
      tomorrowTahajjud.setDate(tomorrowTahajjud.getDate() + 1);
      nextPrayer = { name: 'Tahajjud', timeDate: tomorrowTahajjud };
    } else if (fajrEntry) {
      const tomorrowFajr = new Date(fajrEntry.timeDate);
      tomorrowFajr.setDate(tomorrowFajr.getDate() + 1);
      nextPrayer = { name: 'Fajr', timeDate: tomorrowFajr };
    }
  }

  if (!nextPrayer || prayers.length === 0) return null;
  const meta = PRAYER_ADHKAR_META[nextPrayer.name];
  if (!meta) return null;

  const secondsLeft = Math.max(0, Math.floor((nextPrayer.timeDate.getTime() - currentTime.getTime()) / 1000));
  const isAvailable = secondsLeft === 0;
  const countdown = formatCountdownSeconds(secondsLeft);

  // Format prayer time for the alert message
  const prayerTimeStr = nextPrayer.timeDate.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', hour12: true,
  });

  const handlePress = () => {
    if (isAvailable) {
      onOpen(meta.prayerTab);
    } else {
      const isTahajjud = nextPrayer!.name === 'Tahajjud';
      showAlert(
        isTahajjud ? 'Tahajjud Time Not Yet' : `Available after ${nextPrayer!.name}`,
        isTahajjud
          ? `Tahajjud adhkar unlocks at ${prayerTimeStr} — two hours before Fajr. Come back then.`
          : `This section unlocks at ${prayerTimeStr}. Come back after ${nextPrayer!.name} prayer.`
      );
    }
  };

  return (
    <Pressable
      accessibilityLabel={`Next: ${meta.title}, ${isAvailable ? 'ready' : `in ${countdown}`}`}
      accessibilityRole="button"
      onPress={handlePress}
      style={({ pressed }) => [styles.next, nightMode && styles.cardNight, pressed && styles.pressed]}
    >
      <MaterialIcons name={meta.icon as any} size={20} color={nightMode ? Night.accent : Colors.primary} />
      <View style={styles.fill}>
        <Text {...limit} style={[styles.nextTitle, nightMode && styles.textNight]}>{meta.title}</Text>
        <Text {...limit} style={[styles.note, nightMode && styles.noteNight]}>Next</Text>
      </View>
      <Text {...limit} style={[styles.countdown, nightMode && styles.textNight]}>{isAvailable ? 'Ready' : countdown}</Text>
    </Pressable>
  );
}

function AdhkarCard({ card, nightMode, onOpen, onDismiss }: {
  card: FYCardData;
  nightMode: boolean;
  onOpen: (card: FYCardData) => void;
  onDismiss: (id: string) => void;
}) {
  // Gold rather than red: an earlier wird is a reminder, not a fault.
  const accent = card.isOverdue ? (nightMode ? Night.gold : Colors.gold) : nightMode ? Night.accent : Colors.primary;
  return (
    <View style={[styles.card, nightMode && styles.cardNight]}>
      <Pressable accessibilityRole="button" disabled={!card.route} onPress={() => onOpen(card)} style={({ pressed }) => [styles.cardWords, pressed && styles.pressed]}>
        <MaterialIcons name={card.icon as any} size={22} color={accent} />
        <Text {...limit} style={[styles.cardTitle, nightMode && styles.textNight]}>{card.title}</Text>
        <Text {...limit} style={[styles.note, nightMode && styles.noteNight]}>{card.isOverdue ? 'From earlier today' : card.sub}</Text>
      </Pressable>
      <View style={styles.cardButtons}>
        {card.route ? (
          <Pressable accessibilityLabel={`Open ${card.title}`} accessibilityRole="button" onPress={() => onOpen(card)} style={({ pressed }) => [styles.open, nightMode && styles.openNight, pressed && styles.pressed]}>
            <Text {...limit} style={[styles.openText, nightMode && styles.openTextNight]}>Open</Text>
          </Pressable>
        ) : <View style={styles.fill} />}
        <Pressable accessibilityLabel={`Mark ${card.title} done`} accessibilityRole="button" onPress={() => onDismiss(card.id)} style={({ pressed }) => [styles.tickButton, nightMode && styles.tickButtonNight, pressed && styles.pressed]}>
          <MaterialIcons name="check" size={20} color={nightMode ? Night.accent : Colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

function Track({ title, note, nightMode, children }: { title: string; note: string; nightMode: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.trackSection}>
      <View style={styles.trackHead}>
        <Text {...limit} accessibilityRole="header" style={[styles.trackTitle, nightMode && styles.textNight]}>{title}</Text>
        <Text {...limit} style={[styles.note, nightMode && styles.noteNight]}>{note}</Text>
      </View>
      {children}
    </View>
  );
}

const COUNTERS: WirdCounterInfo[] = [
  { id: 'durood', title: 'Daily Durood', caption: 'Dedicate to Durood — your worries solved, sins forgiven · Tirmidhi', image: require('@/assets/images/background/gates.jpg') },
  { id: 'istighfar', title: 'Astaghfirullah', caption: '100× daily — all sins forgiven · Bukhari 6307', image: require('@/assets/images/background/tawbah.jpg') },
  { id: 'tawhid', title: 'La ilaha illallah', caption: 'Whoever says it sincerely gains the Prophet’s intercession · Bukhari 99', image: require('@/assets/images/background/tawhid.jpg') },
];

export function DailyWirdSections({
  prayers, nightMode, currentTime, hijriDay, hijriMonthName,
}: {
  prayers: { name: string; timeDate: Date }[];
  nightMode: boolean;
  currentTime: Date;
  hijriDay: number;
  hijriMonthName?: string;
}) {
  const router = useRouter();

  // Use Fajr as the day boundary — before Fajr counts as the previous day
  const fajrPrayer = prayers.find(p => p.name === 'Fajr');
  const referenceDate = new Date(currentTime);
  if (fajrPrayer && currentTime < fajrPrayer.timeDate) {
    referenceDate.setDate(referenceDate.getDate() - 1);
  }
  const todayKey = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(2, '0')}-${String(referenceDate.getDate()).padStart(2, '0')}`;
  const storageKey = `foryou_done_${todayKey}`;

  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);

    AsyncStorage.getItem(storageKey).then(val => {
      if (!active) return;

      if (val) {
        try {
          const parsed = JSON.parse(val);
          const next = new Set(Array.isArray(parsed) ? parsed : []);
          const filtered = new Set(
            Array.from(next).filter((id) => !NON_PERSISTED_REMINDER_IDS.has(String(id)))
          );
          setDismissed(filtered);
          if (filtered.size !== next.size) {
            AsyncStorage.setItem(storageKey, JSON.stringify(Array.from(filtered))).catch(() => {});
          }
        } catch {
          setDismissed(new Set());
        }
      } else {
        // Reset dismissal state when the day changes and no cards are dismissed yet.
        setDismissed(new Set());
      }

      setLoaded(true);
    }).catch(() => {
      if (!active) return;
      setDismissed(new Set());
      setLoaded(true);
    });

    return () => {
      active = false;
    };
  }, [storageKey]);

  // Dismiss only — does NOT navigate
  const dismissOnly = useCallback(async (id: string) => {
    const next = new Set(dismissed);
    next.add(id);
    setDismissed(next);
    AsyncStorage.setItem(storageKey, JSON.stringify([...next])).catch(() => {});
  }, [dismissed, storageKey]);

  // Open card — navigates but does NOT dismiss
  const openCard = useCallback((card: FYCardData) => {
    if (card.route) {
      if (card.prayerTab) {
        router.push(`${card.route}?prayerTime=${card.prayerTab}&openAt=${Date.now()}` as any);
      } else {
        router.push(card.route as any);
      }
    }
  }, [router]);

  if (!loaded) return null;

  const PRAYER_ORDER = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  const cards: FYCardData[] = [];

  // ── Pre-Fajr adhkar — shown when it is currently before Fajr (night window)
  const fajrPrayerObj = prayers.find(p => p.name === 'Fajr');
  const ishaObj = prayers.find(p => p.name === 'Isha');
  const isPreFajr = fajrPrayerObj ? currentTime < fajrPrayer!.timeDate : false;
  // Only show Pre-Fajr card after Isha has passed (proper night window)
  const ishaHasPassed = ishaObj ? ishaObj.timeDate <= currentTime : false;

  // Tahajjud window: 2 hours before Fajr (takes priority over generic pre-fajr card)
  const tahajjudUnlockTime = fajrPrayerObj
    ? new Date(fajrPrayerObj.timeDate.getTime() - 2 * 60 * 60 * 1000)
    : null;
  const inTahajjudWindow = tahajjudUnlockTime
    ? currentTime >= tahajjudUnlockTime && currentTime < fajrPrayer!.timeDate
    : false;

  // Show Tahajjud card during the 2h window before Fajr
  if (inTahajjudWindow && !dismissed.has(TAHAJJUD_CARD_DATA.id)) {
    cards.push(TAHAJJUD_CARD_DATA);
  }

  // Show generic Pre-Fajr card only OUTSIDE the Tahajjud window (earlier night)
  if (isPreFajr && ishaHasPassed && !inTahajjudWindow && !dismissed.has(PRE_FAJR_CARD_DATA.id)) {
    cards.push(PRE_FAJR_CARD_DATA);
  }

  // Determine which prayer's window has expired (next prayer has started)
  const PRAYER_NEXT_MAP: Record<string, string> = {
    Fajr: 'Ishraq', Dhuhr: 'Asr', Asr: 'Maghrib', Maghrib: 'Isha',
  };

  // Prayer adhkar cards — appear when that salah time has passed, persist until checked
  // Marked as overdue once the NEXT prayer has started
  PRAYER_ORDER.forEach(name => {
    const prayer = prayers.find(p => p.name === name);
    if (prayer && prayer.timeDate <= currentTime) {
      const card = PRAYER_ADHKAR_CARDS[name];
      if (card && !dismissed.has(card.id)) {
        const nextName = PRAYER_NEXT_MAP[name];
        // Fallback for legacy datasets that may not include Ishraq explicitly.
        const nextEntry = nextName
          ? (prayers.find(p => p.name === nextName)
            ?? (name === 'Fajr' ? prayers.find(p => p.name === 'Dhuhr') : null))
          : null;
        const isOverdue = nextEntry ? nextEntry.timeDate <= currentTime : false;
        cards.push({ ...card, isOverdue });
      }
    }
  });

  // ── Post-Jumu'ah adhkar — Fridays after 2nd Jamaat time
  const isFridayNow = currentTime.getDay() === 5;
  if (isFridayNow) {
    const y = currentTime.getFullYear();
    const lsm = new Date(y, 2, 31); while (lsm.getDay() !== 0) lsm.setDate(lsm.getDate() - 1);
    const lso = new Date(y, 9, 31); while (lso.getDay() !== 0) lso.setDate(lso.getDate() - 1);
    const isBST = currentTime >= lsm && currentTime < lso;
    const jamaat2Hour = isBST ? 14 : 13;
    const jamaat2Time = new Date(currentTime);
    jamaat2Time.setHours(jamaat2Hour, 30, 0, 0);
    const postJumuahId = `adhkar-post-jumuah-${todayKey}`;
    if (currentTime >= jamaat2Time && !dismissed.has(postJumuahId)) {
      cards.push({ id: postJumuahId, ...POST_JUMUAH_CARD_DATA });
    }
  }

  // Jumu'ah reminder on Fridays (before Jumu'ah)
  const jumuahId = `jumuah-${todayKey}`;
  if (isFridayNow && !dismissed.has(jumuahId)) {
    const y2 = currentTime.getFullYear();
    const lsm2 = new Date(y2, 2, 31); while (lsm2.getDay() !== 0) lsm2.setDate(lsm2.getDate() - 1);
    const lso2 = new Date(y2, 9, 31); while (lso2.getDay() !== 0) lso2.setDate(lso2.getDate() - 1);
    const bstNow = currentTime >= lsm2 && currentTime < lso2;
    const j2h = bstNow ? 14 : 13;
    const j2cutoff = new Date(currentTime); j2cutoff.setHours(j2h, 30, 0, 0);
    if (currentTime < j2cutoff) {
      cards.push({
        id: jumuahId,
        icon: 'star',
        color: '#a57c28',
        title: "Jumu'ah Mubarak",
        sub: 'Recite Surah Al-Kahf & send abundant Salawat today.',
        badge: 'Friday',
      });
    }
  }

  const allDone = cards.length === 0;

  // Augmented prayers for countdown (includes Tahajjud virtual entry)
  const tahajjudForCountdown = fajrPrayerObj
    ? new Date(fajrPrayerObj.timeDate.getTime() - 2 * 60 * 60 * 1000)
    : null;
  const augmentedPrayersForCountdown = tahajjudForCountdown
    ? [{ name: 'Tahajjud', timeDate: tahajjudForCountdown }, ...prayers]
    : prayers;

  const showQuran = Platform.OS === 'web' || !dismissed.has(`quran-portion-${todayKey}`);
  const counters = COUNTERS.filter((counter) => !dismissed.has(`${counter.id}-${todayKey}`));

  const bedTimeId = `bedtime-${todayKey}`;
  const bedTime: FYCardData | null = ishaHasPassed && !dismissed.has(bedTimeId)
    ? { id: bedTimeId, icon: 'nights-stay', color: Colors.primary, title: 'Night Adhkar', sub: '3 essentials before sleep', route: '/(tabs)/duas' }
    : null;
  const openBedTime = () => router.push(`/(tabs)/duas?prayerTime=after-isha&group=Before+Sleep&openAt=${Date.now()}` as any);

  return (
    <View style={styles.sections}>
      {showQuran ? (
        <Track nightMode={nightMode} note="Build a steady recitation rhythm" title="Daily Quran">
          <QuranPortionCard
            nightMode={nightMode}
            todayKey={todayKey}
            dismissed={dismissed}
            onDismiss={dismissOnly}
            hijriDay={hijriDay}
            hijriMonthName={hijriMonthName}
          />
        </Track>
      ) : null}

      <Track nightMode={nightMode} note={allDone ? 'All caught up. Check back after the next Salah.' : 'Stay consistent with adhkar throughout the prayer day.'} title="Adhkar after each salah">
        {cards.length > 0 || bedTime ? (
          <ScrollView horizontal contentContainerStyle={styles.scrollRow} showsHorizontalScrollIndicator={false} style={styles.bleed}>
            {cards.map((card) => <AdhkarCard key={card.id} card={card} nightMode={nightMode} onDismiss={dismissOnly} onOpen={openCard} />)}
            {bedTime ? <AdhkarCard card={bedTime} nightMode={nightMode} onDismiss={dismissOnly} onOpen={openBedTime} /> : null}
          </ScrollView>
        ) : null}
        <NextAdhkarCountdownCard nightMode={nightMode} prayers={augmentedPrayersForCountdown} currentTime={currentTime} onOpen={(prayerTab) => router.push(`/(tabs)/duas?prayerTime=${prayerTab}&openAt=${Date.now()}` as any)} />
      </Track>

      {counters.length > 0 ? (
        <Track nightMode={nightMode} note="Your count is kept until tomorrow" title="Daily counters">
          <ScrollView horizontal contentContainerStyle={styles.scrollRow} showsHorizontalScrollIndicator={false} style={styles.bleed}>
            {counters.map((info) => <WirdCounter key={info.id} dismissed={dismissed} info={info} onDismiss={dismissOnly} todayKey={todayKey} />)}
          </ScrollView>
        </Track>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  sections: { gap: 28, paddingTop: 12 },
  trackSection: { gap: 12 },
  trackHead: { gap: 1 },
  trackTitle: { ...Typography.titleLarge, color: Colors.forest },
  note: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  noteNight: { color: Night.textSub },
  textNight: { color: Night.text },
  bleed: { marginHorizontal: -Spacing.md },
  scrollRow: { gap: 10, paddingHorizontal: Spacing.md, alignItems: 'stretch' },

  quran: { borderRadius: Radius.lg, overflow: 'hidden', backgroundColor: Colors.forestDeep },
  quranImage: { borderRadius: Radius.lg },
  quranShade: { gap: 14, padding: 16, backgroundColor: '#0c1f1ab3' },
  quranTop: { flexDirection: 'row' },
  quranBadge: { fontFamily: Fonts.medium, color: Colors.goldOnGreen, fontSize: 14.5, lineHeight: 20 },
  quranTitle: { ...Typography.displayMedium, color: '#ffffff' },
  quranAyahs: { fontFamily: Fonts.medium, color: '#ffffff', fontSize: 15.5, lineHeight: 22 },
  quranSub: { color: '#e6ece8', fontSize: 15, lineHeight: 21 },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1, minHeight: 48, justifyContent: 'center', paddingHorizontal: 8, borderRadius: Radius.md, borderWidth: 1, borderColor: '#ffffff80', backgroundColor: '#0a151266' },
  buttonMain: { backgroundColor: Colors.goldButton, borderColor: Colors.goldButton },
  buttonText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 15.5, lineHeight: 21, textAlign: 'center' },
  buttonTextMain: { color: Colors.goldButtonText },
  catchup: { gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#ffffff33' },
  catchupTitle: { fontFamily: Fonts.semibold, color: Colors.goldOnGreen, fontSize: 15.5, lineHeight: 21 },
  catchupBody: { color: '#ffffff', fontSize: 15, lineHeight: 21, marginBottom: 5 },
  choice: { gap: 6 },
  choiceLabel: { fontFamily: Fonts.medium, color: '#e6ece8', fontSize: 14, lineHeight: 19 },
  segments: { flexDirection: 'row', gap: 4, padding: 3, borderRadius: Radius.md, backgroundColor: '#0a1512a6' },
  segment: { flex: 1, minHeight: 42, justifyContent: 'center', paddingHorizontal: 2, borderRadius: Radius.sm },
  segmentOn: { backgroundColor: '#f8f4e8' },
  segmentText: { fontFamily: Fonts.medium, color: '#ffffff', fontSize: 14.5, lineHeight: 20, textAlign: 'center' },
  segmentTextOn: { fontFamily: Fonts.semibold, color: Colors.forest },

  card: { width: 214, justifyContent: 'space-between', borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface },
  cardNight: { backgroundColor: Night.surfaceAlt, borderColor: Night.borderStrong },
  cardWords: { gap: 4, padding: 14, paddingBottom: 10 },
  cardTitle: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 16.5, lineHeight: 23, marginTop: 4 },
  cardButtons: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 12 },
  open: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: Radius.md, backgroundColor: Colors.primary },
  openNight: { backgroundColor: Night.accent },
  openText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 15, lineHeight: 20, textAlign: 'center' },
  openTextNight: { color: Night.bg },
  tickButton: { width: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong },
  tickButtonNight: { borderColor: Night.borderStrong },
  next: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface },
  nextTitle: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 16, lineHeight: 22 },
  countdown: { fontFamily: Fonts.bold, width: 112, color: Colors.textPrimary, fontSize: 17, lineHeight: 23, textAlign: 'right', fontVariant: ['lining-nums', 'tabular-nums'] },
});
