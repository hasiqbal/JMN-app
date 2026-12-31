import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Segments } from '@/components/ui/Choice';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Switch } from '@/components/ui/Switch';
import { Text, TextInput } from '@/components/ui/Text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPlayer } from 'expo-audio';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { APP_CONFIG } from '@/constants/config';
import { Colors, Fonts, Radius, Spacing, Typography } from '@/constants/theme';
import {
  type AudioSource,
  type Station,
  type StreamId,
  type StreamScreenProps,
  ANDROID_PLAYER_BOOTSTRAP_DELAY_MS,
  BOTTOM_PLAYER_COLLAPSED_HEIGHT,
  buildQiraatTrackUrl,
  buildSurahTrackUrl,
  DAY,
  EXPO_GO_NOTIFICATIONS_FALLBACK,
  formatPlaybackClock,
  getNextJuzNumber,
  getNextSurahNumber,
  getPreviousJuzNumber,
  getPreviousSurahNumber,
  HADR_JUZ_TRACKS,
  isQariReciterStation,
  isSurahTemplateStation,
  JUZ_START_SURAH,
  LIVE_NOTIFICATION_CHANNEL_ID,
  MAX_TIMESHIFT_SEC,
  NIGHT,
  normalizeTrackFile,
  NOTIF_KEY,
  readSingleQueryParam,
  resolveAudioSourceUri,
  REWIND_SEEK_SETTLE_MS,
  REWIND_STEP_SEC,
  sanitizeQariPathSegment,
  SEEK_EPSILON_SEC,
  stationImageSource,
  SURAH_NAMES,
  SURAH_LIST,
} from '@/components/stream/streamConfig';
import {
  ensureAndroidStreamPlaybackNotificationChannel,
  getNotificationsModule,
} from '@/hooks/useAndroidNotificationChannels';
import { useJmnLiveStatus } from '@/hooks/useJmnLiveStatus';
import { useNightMode } from '@/hooks/useNightMode';
import { refreshJmnLiveStatus } from '@/services/liveService';
import {
  STREAM_PLAYBACK_NOTIFICATION_CATEGORY_ID,
  STREAM_PLAYBACK_NOTIFICATION_CHANNEL_ID,
  STREAM_PLAYBACK_NOTIFICATION_SCOPE,
} from '@/constants/streamPlaybackNotifications';
import { registerStreamPlaybackActionHandler } from '@/services/streamPlaybackActionBridge';

function PulsingDot({ active }: { active: boolean }) {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    opacity.stopAnimation();
    if (!active) {
      opacity.setValue(0.35);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
        Animated.timing(opacity, { toValue: 0.35, duration: 600, useNativeDriver: Platform.OS !== 'web' }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, opacity]);

  return <Animated.View style={[styles.livePulseDot, { opacity }]} />;
}

function EqualizerBars({ active, color }: { active: boolean; color: string }) {
  const wave = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    wave.stopAnimation();
    if (!active) {
      wave.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.timing(wave, {
        toValue: 1,
        duration: 850,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    loop.start();
    return () => loop.stop();
  }, [active, wave]);

  const barOne = wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1, 0.45] });
  const barTwo = wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.95, 0.45, 0.85] });
  const barThree = wave.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 0.9, 0.35] });

  return (
    <View style={styles.eqWrap}>
      <Animated.View style={[styles.eqBar, { backgroundColor: color, transform: [{ scaleY: barOne }] }]} />
      <Animated.View style={[styles.eqBar, { backgroundColor: color, transform: [{ scaleY: barTwo }] }]} />
      <Animated.View style={[styles.eqBar, { backgroundColor: color, transform: [{ scaleY: barThree }] }]} />
    </View>
  );
}

export function StreamScreen({ previewVariant, autoPlayOnMount = false }: StreamScreenProps) {
  const router = useRouter();
  const params = useLocalSearchParams<{
    autoplayLive?: string | string[];
    autoplayIntentId?: string | string[];
    qari?: string | string[];
    qariPath?: string | string[];
    track?: string | string[];
    trackFile?: string | string[];
  }>();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const { nightMode } = useNightMode();
  const { isLive } = useJmnLiveStatus({ enabled: isFocused });

  const notificationAutoplayFlag = readSingleQueryParam(params.autoplayLive);
  const notificationAutoplayIntentId = readSingleQueryParam(params.autoplayIntentId);
  const qiraatParamQariPath = readSingleQueryParam(params.qariPath) ?? readSingleQueryParam(params.qari);
  const qiraatParamTrackFile = readSingleQueryParam(params.trackFile) ?? readSingleQueryParam(params.track);
  const qiraatQariPath = sanitizeQariPathSegment(
    qiraatParamQariPath,
  );
  const qiraatTrackFile = normalizeTrackFile(
    qiraatParamTrackFile,
  );

  const [activeStationId, setActiveStationId] = useState<StreamId>('masjid');
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioPaused, setAudioPaused] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [playingSurah, setPlayingSurah] = useState<number | null>(null);
  const [surahPickerOpen, setSurahPickerOpen] = useState(false);
  const [surahSearch, setSurahSearch] = useState('');
  const [selectedSurahStationId, setSelectedSurahStationId] = useState<string | null>(null);
  const [selectedSurahByStation, setSelectedSurahByStation] = useState<Record<string, number>>({});
  const [notifyEnabled, setNotifyEnabled] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hadrOpen, setHadrOpen] = useState(false);
  const [selectedHadrJuz, setSelectedHadrJuz] = useState<number>(1);
  const [playingHadrJuz, setPlayingHadrJuz] = useState<number | null>(null);
  const [downloadingAllHadr, setDownloadingAllHadr] = useState(false);
  const [downloadAllProgress, setDownloadAllProgress] = useState<{ done: number; total: number } | null>(null);
  const [downloadingHadrJuzSet, setDownloadingHadrJuzSet] = useState<Record<number, boolean>>({});
  const [cachedHadrJuzSet, setCachedHadrJuzSet] = useState<Record<number, boolean>>({});
  const [rewindNotice, setRewindNotice] = useState<string | null>(null);
  const [playbackPositionSec, setPlaybackPositionSec] = useState(0);
  const [playbackDurationSec, setPlaybackDurationSec] = useState(0);
  const [seekDraftSec, setSeekDraftSec] = useState<number | null>(null);
  const [timeshiftDraftSec, setTimeshiftDraftSec] = useState<number | null>(null);
  const [timeshiftSec, setTimeshiftSec] = useState(0);
  const [bottomPlayerExpanded, setBottomPlayerExpanded] = useState(false);
  const [repeatEnabled, setRepeatEnabled] = useState(false);

  const soundRef = useRef<AudioPlayer | null>(null);
  const webAudioRef = useRef<any>(null);
  const allPlayersRef = useRef<Set<AudioPlayer>>(new Set());
  const allWebAudiosRef = useRef<Set<any>>(new Set());
  const playRequestIdRef = useRef(0);
  const playHadrJuzRef = useRef<((juz: number, options?: { closeSheet?: boolean; promptDownload?: boolean }) => Promise<void>) | null>(null);
  const playSurahTrackRef = useRef<((stationId: string, surah: number) => Promise<void>) | null>(null);
  const activeStationIdRef = useRef<StreamId>('masjid');
  const playingHadrJuzRef = useRef<number | null>(null);
  const playingSurahRef = useRef<number | null>(null);
  const surahTemplateStationIdsRef = useRef<Set<string>>(new Set());
  const repeatEnabledRef = useRef(false);
  const autoAdvanceLockRef = useRef(false);
  const playbackStartedAtRef = useRef<number | null>(null);
  const playbackPositionSecRef = useRef(0);
  const playbackDurationSecRef = useRef(0);
  const timeshiftSecRef = useRef(0);
  const seekQueueRef = useRef<Promise<void>>(Promise.resolve());
  const bottomPlayerTranslateY = useRef(new Animated.Value(0)).current;
  const bottomPlayerTranslateYRef = useRef(0);
  const bottomPlayerTravelRef = useRef(0);
  const bottomPlayerDragStartRef = useRef(0);
  const audioModeReadyRef = useRef(false);
  const streamNotificationPermissionReadyRef = useRef(false);
  const activePlaybackNotificationIdRef = useRef<string | null>(null);
  const playbackNotificationRequestIdRef = useRef(0);
  const autoplayAttempted = useRef(false);
  const handledNotificationAutoplayIntentRef = useRef<string | null>(null);
  const revealAnim = useRef(new Animated.Value(0)).current;

  const hadrCacheDir = useMemo(() => {
    if (!FileSystem.documentDirectory) return null;
    return `${FileSystem.documentDirectory}hadr-juz-cache`;
  }, []);

  const hadrUsesRemoteTracks = useMemo(
    () => Array.from({ length: 30 }, (_, index) => index + 1).some((juz) => typeof HADR_JUZ_TRACKS[juz] === 'string'),
    [],
  );

  const buildHadrCacheFileUri = useCallback((juz: number) => {
    if (!hadrCacheDir) return null;
    return `${hadrCacheDir}/juz-${String(juz).padStart(2, '0')}.mp3`;
  }, [hadrCacheDir]);

  const ensureHadrCacheDirectory = useCallback(async () => {
    if (!hadrCacheDir) return false;

    try {
      await FileSystem.makeDirectoryAsync(hadrCacheDir, { intermediates: true });
      return true;
    } catch {
      return false;
    }
  }, [hadrCacheDir]);

  const getCachedHadrTrackUri = useCallback(async (juz: number) => {
    const targetUri = buildHadrCacheFileUri(juz);
    if (!targetUri) return null;

    try {
      const info = await FileSystem.getInfoAsync(targetUri);
      return info.exists ? targetUri : null;
    } catch {
      return null;
    }
  }, [buildHadrCacheFileUri]);

  const promptHadrDownloadChoice = useCallback((juz: number) => {
    return new Promise<'stream' | 'download' | 'cancel'>((resolve) => {
      Alert.alert(
        'Hadr playback option',
        `Play Juz ${juz} now or download it to local cache for offline playback.`,
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve('cancel') },
          { text: 'Stream now', onPress: () => resolve('stream') },
          { text: 'Download & play', onPress: () => resolve('download') },
        ],
        { cancelable: true, onDismiss: () => resolve('cancel') },
      );
    });
  }, []);

  const promptDownloadAllChoice = useCallback(() => {
    return new Promise<boolean>((resolve) => {
      Alert.alert(
        'Download full Hadr pack',
        'Download all 30 Hadr Juz files for offline playback? This can use significant storage.',
        [
          { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
          { text: 'Download all', onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
  }, []);

  const downloadHadrTrackToCache = useCallback(async (juz: number, source: string): Promise<string | null> => {
    const cacheReady = await ensureHadrCacheDirectory();
    if (!cacheReady) {
      return null;
    }

    const targetUri = buildHadrCacheFileUri(juz);
    if (!targetUri) {
      return null;
    }

    try {
      const download = await FileSystem.downloadAsync(source, targetUri);
      if (download.status >= 200 && download.status < 300) {
        return download.uri;
      }
    } catch {
      // ignore and return null so caller can fallback/continue
    }

    return null;
  }, [buildHadrCacheFileUri, ensureHadrCacheDirectory]);

  const refreshCachedHadrStatus = useCallback(async () => {
    if (Platform.OS === 'web' || !hadrUsesRemoteTracks) {
      setCachedHadrJuzSet({});
      return;
    }

    const next: Record<number, boolean> = {};

    for (let juz = 1; juz <= 30; juz += 1) {
      const cached = await getCachedHadrTrackUri(juz);
      if (cached) next[juz] = true;
    }

    setCachedHadrJuzSet(next);
  }, [getCachedHadrTrackUri, hadrUsesRemoteTracks]);

  useEffect(() => {
    if (Platform.OS === 'web' || hadrUsesRemoteTracks || !hadrCacheDir) return;

    // Remove stale remote-cache files so Hadr always plays bundled juz-* assets.
    void FileSystem.deleteAsync(hadrCacheDir, { idempotent: true }).catch(() => {});
  }, [hadrCacheDir, hadrUsesRemoteTracks]);

  const downloadSingleHadrJuz = useCallback(async (juz: number) => {
    if (Platform.OS === 'web' || downloadingAllHadr || downloadingHadrJuzSet[juz]) return;

    if (!hadrUsesRemoteTracks) {
      setRewindNotice('These recordings are already on your phone.');
      return;
    }

    const source = HADR_JUZ_TRACKS[juz];
    if (typeof source !== 'string') {
      setRewindNotice(`Juz ${juz} audio is currently unavailable.`);
      return;
    }

    const existing = await getCachedHadrTrackUri(juz);
    if (existing) {
      setCachedHadrJuzSet((prev) => ({ ...prev, [juz]: true }));
      setRewindNotice(`Juz ${juz} is already downloaded.`);
      return;
    }

    setDownloadingHadrJuzSet((prev) => ({ ...prev, [juz]: true }));
    setRewindNotice(`Downloading Juz ${juz}...`);

    try {
      const savedUri = await downloadHadrTrackToCache(juz, source);
      if (savedUri) {
        setCachedHadrJuzSet((prev) => ({ ...prev, [juz]: true }));
        setRewindNotice(`Downloaded Juz ${juz} for offline playback.`);
      } else {
        setRewindNotice(`Download failed for Juz ${juz}.`);
      }
    } finally {
      setDownloadingHadrJuzSet((prev) => {
        const copy = { ...prev };
        delete copy[juz];
        return copy;
      });
    }
  }, [downloadHadrTrackToCache, downloadingAllHadr, downloadingHadrJuzSet, getCachedHadrTrackUri, hadrUsesRemoteTracks]);

  const downloadAllHadrJuz = useCallback(async () => {
    if (Platform.OS === 'web' || downloadingAllHadr) return;

    if (!hadrUsesRemoteTracks) {
      setRewindNotice('These recordings are already on your phone.');
      return;
    }

    const approved = await promptDownloadAllChoice();
    if (!approved) return;

    const allJuz = Array.from({ length: 30 }, (_, index) => index + 1)
      .filter((juz) => typeof HADR_JUZ_TRACKS[juz] === 'string') as number[];

    if (!allJuz.length) {
      setRewindNotice('There is nothing to download at the moment.');
      return;
    }

    setDownloadingAllHadr(true);
    setDownloadAllProgress({ done: 0, total: allJuz.length });
    setRewindNotice('Download started…');

    let completed = 0;

    try {
      for (const juz of allJuz) {
        const source = HADR_JUZ_TRACKS[juz];
        if (typeof source !== 'string') continue;

        const existing = await getCachedHadrTrackUri(juz);
        if (existing) {
          completed += 1;
          setDownloadAllProgress({ done: completed, total: allJuz.length });
          continue;
        }

        const savedUri = await downloadHadrTrackToCache(juz, source);
        if (savedUri) {
          completed += 1;
          setDownloadAllProgress({ done: completed, total: allJuz.length });
          setRewindNotice(`Downloaded Juz ${juz}. (${completed}/${allJuz.length})`);
        }
      }

      if (completed === allJuz.length) {
        setRewindNotice('Every Juz is now saved on this phone.');
      } else {
        setRewindNotice(`Downloaded ${completed}/${allJuz.length} Juz. You can try again later.`);
      }

      await refreshCachedHadrStatus();
    } finally {
      setDownloadingAllHadr(false);
      setTimeout(() => setDownloadAllProgress(null), 1800);
    }
  }, [downloadHadrTrackToCache, downloadingAllHadr, getCachedHadrTrackUri, hadrUsesRemoteTracks, promptDownloadAllChoice, refreshCachedHadrStatus]);

  const resolveHadrPlaybackSource = useCallback(async (
    juz: number,
    source: AudioSource,
    options?: { promptDownload?: boolean },
  ): Promise<AudioSource | null> => {
    if (typeof source !== 'string' || Platform.OS === 'web' || !hadrUsesRemoteTracks) {
      return source;
    }

    const cachedUri = await getCachedHadrTrackUri(juz);
    if (cachedUri) {
      setRewindNotice(`Playing downloaded Juz ${juz}.`);
      return cachedUri;
    }

    const shouldPrompt = options?.promptDownload ?? true;
    if (!shouldPrompt) {
      return source;
    }

    const decision = await promptHadrDownloadChoice(juz);
    if (decision === 'cancel') {
      return null;
    }

    if (decision === 'stream') {
      return source;
    }

    setRewindNotice(`Downloading Juz ${juz} for offline playback...`);
    const savedUri = await downloadHadrTrackToCache(juz, source);
    if (savedUri) {
      setRewindNotice(`Downloaded Juz ${juz}. Offline playback ready.`);
      return savedUri;
    }

    setRewindNotice('Download failed. Streaming instead.');
    return source;
  }, [downloadHadrTrackToCache, getCachedHadrTrackUri, hadrUsesRemoteTracks, promptHadrDownloadChoice]);

  const palette = nightMode ? NIGHT : DAY;
  const isNarrowViewport = viewportWidth <= 390;
  const bottomPlayerSafeInset = Math.max(insets.bottom, 0);
  const bottomPlayerCollapsedHeight = BOTTOM_PLAYER_COLLAPSED_HEIGHT + bottomPlayerSafeInset;
  const bottomPlayerExpandedHeight = useMemo(
    () => Math.min(420, Math.max(290, Math.round(viewportHeight * 0.62))) + bottomPlayerSafeInset,
    [bottomPlayerSafeInset, viewportHeight],
  );
  const bottomPlayerTravel = Math.max(0, bottomPlayerExpandedHeight - bottomPlayerCollapsedHeight);

  const qariCardWidth = useMemo(() => {
    const preferred = Math.round(viewportWidth * (isNarrowViewport ? 0.78 : 0.74));
    return Math.max(248, Math.min(322, preferred));
  }, [isNarrowViewport, viewportWidth]);

  const accentColor = palette.accent;

  const radioStreams = useMemo(
    () => APP_CONFIG.radioStreams as Station[],
    [],
  );

  useEffect(() => {
    if (!hadrOpen) return;
    void refreshCachedHadrStatus();
  }, [hadrOpen, refreshCachedHadrStatus]);

  const masjidStation = useMemo(
    () => radioStreams.find((station) => station.id === 'masjid') ?? null,
    [radioStreams],
  );

  const qariStations = useMemo(
    () => radioStreams.filter(isQariReciterStation),
    [radioStreams],
  );

  const qariStationIds = useMemo(
    () => new Set(qariStations.map((station) => station.id)),
    [qariStations],
  );

  const otherStations = useMemo(
    () => radioStreams.filter((station) => station.id !== 'masjid' && !qariStationIds.has(station.id)),
    [qariStationIds, radioStreams],
  );

  const surahTemplateStationIds = useMemo(
    () => new Set(radioStreams.filter(isSurahTemplateStation).map((station) => station.id)),
    [radioStreams],
  );

  const selectedSurahStation = useMemo(
    () => (selectedSurahStationId ? radioStreams.find((item) => item.id === selectedSurahStationId) ?? null : null),
    [radioStreams, selectedSurahStationId],
  );

  const selectedSurahForStation = useMemo(
    () => (selectedSurahStationId ? selectedSurahByStation[selectedSurahStationId] ?? 1 : 1),
    [selectedSurahByStation, selectedSurahStationId],
  );

  const filteredSurahs = useMemo(() => {
    const term = surahSearch.trim().toLowerCase();
    if (!term) return SURAH_LIST;
    return SURAH_LIST.filter(
      (item) => item.name.toLowerCase().includes(term) || String(item.num).startsWith(term),
    );
  }, [surahSearch]);

  const updatePlaybackPosition = useCallback((positionSec: number) => {
    if (!Number.isFinite(positionSec)) return;
    const normalized = Math.max(0, positionSec);
    playbackPositionSecRef.current = normalized;
    setPlaybackPositionSec((prev) => (Math.abs(prev - normalized) >= 0.2 ? normalized : prev));
  }, []);

  const updatePlaybackDuration = useCallback((durationSec: number) => {
    const normalized = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
    playbackDurationSecRef.current = normalized;
    setPlaybackDurationSec((prev) => (Math.abs(prev - normalized) >= 0.5 ? normalized : prev));
  }, []);

  useEffect(() => {
    activeStationIdRef.current = activeStationId;
  }, [activeStationId]);

  useEffect(() => {
    playingHadrJuzRef.current = playingHadrJuz;
  }, [playingHadrJuz]);

  useEffect(() => {
    playingSurahRef.current = playingSurah;
  }, [playingSurah]);

  useEffect(() => {
    surahTemplateStationIdsRef.current = surahTemplateStationIds;
  }, [surahTemplateStationIds]);

  useEffect(() => {
    repeatEnabledRef.current = repeatEnabled;
  }, [repeatEnabled]);

  useEffect(() => {
    if (Platform.OS === 'web' || !hadrOpen) return;

    const currentJuz = Math.max(1, Math.min(30, selectedHadrJuz));
    const warmupJuz = [
      currentJuz,
      getPreviousJuzNumber(currentJuz),
      getNextJuzNumber(currentJuz),
    ];

    warmupJuz.forEach((juz) => {
      const source = HADR_JUZ_TRACKS[juz];
      if (!source || typeof source !== 'number') return;
      const asset = Asset.fromModule(source);
      if (!asset.localUri) {
        void asset.downloadAsync().catch(() => {});
      }
    });
  }, [hadrOpen, selectedHadrJuz]);

  useEffect(() => {
    AsyncStorage.getItem(NOTIF_KEY).then((value) => {
      if (value === null) {
        setNotifyEnabled(true);
        void AsyncStorage.setItem(NOTIF_KEY, 'true').catch(() => {});
        return;
      }

      setNotifyEnabled(value === 'true');
    });
  }, []);

  useEffect(() => {
    const playersRef = allPlayersRef;
    const webAudiosRef = allWebAudiosRef;

    return () => {
      playRequestIdRef.current += 1;

      const playersSet = playersRef.current;
      const playersToStop = new Set<AudioPlayer>(playersSet);
      if (soundRef.current) playersToStop.add(soundRef.current);
      playersSet.clear();
      soundRef.current = null;

      const webAudiosSet = webAudiosRef.current;
      const webAudiosToStop = new Set<any>(webAudiosSet);
      if (webAudioRef.current) webAudiosToStop.add(webAudioRef.current);
      webAudiosSet.clear();
      webAudioRef.current = null;

      playersToStop.forEach((player) => {
        try {
          player.pause();
        } catch {
          // Ignore pause failures while unmounting.
        }

        try {
          void player.seekTo(0).catch(() => {});
        } catch {
          // Some streams don't support seek.
        }

        try {
          player.remove();
        } catch {
          // Ignore removal failures while unmounting.
        }
      });

      webAudiosToStop.forEach((webAudio) => {
        try {
          webAudio.pause();
        } catch {
          // Ignore web pause failures while unmounting.
        }

        try {
          webAudio.currentTime = 0;
        } catch {
          // Some streams don't support setting current time.
        }

        try {
          webAudio.src = '';
          if (typeof webAudio.load === 'function') webAudio.load();
        } catch {
          // Ignore web cleanup failures while unmounting.
        }
      });

      playbackStartedAtRef.current = null;
      playbackPositionSecRef.current = 0;
      playbackDurationSecRef.current = 0;
      timeshiftSecRef.current = 0;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    setAudioModeAsync({
      allowsRecording: false,
      shouldPlayInBackground: true,
      playsInSilentMode: true,
      shouldRouteThroughEarpiece: false,
      interruptionModeAndroid: 'doNotMix',
    })
      .then(() => {
        audioModeReadyRef.current = true;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    revealAnim.setValue(0);
    Animated.timing(revealAnim, {
      toValue: 1,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [revealAnim]);

  useEffect(() => {
    bottomPlayerTravelRef.current = bottomPlayerTravel;
    const next = bottomPlayerExpanded ? 0 : bottomPlayerTravel;
    bottomPlayerTranslateYRef.current = next;
    bottomPlayerTranslateY.setValue(next);
  }, [bottomPlayerExpanded, bottomPlayerTravel, bottomPlayerTranslateY]);

  const animateBottomPlayer = useCallback((expand: boolean) => {
    const toValue = expand ? 0 : bottomPlayerTravelRef.current;
    setBottomPlayerExpanded(expand);

    Animated.spring(bottomPlayerTranslateY, {
      toValue,
      damping: 26,
      stiffness: 260,
      mass: 0.9,
      overshootClamping: true,
      useNativeDriver: true,
    }).start(() => {
      bottomPlayerTranslateYRef.current = toValue;
    });
  }, [bottomPlayerTranslateY]);

  const bottomPlayerPanResponder = useMemo(
    () => PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) => {
        return Math.abs(gesture.dy) > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx);
      },
      onPanResponderGrant: () => {
        bottomPlayerTranslateY.stopAnimation((value) => {
          bottomPlayerTranslateYRef.current = value;
          bottomPlayerDragStartRef.current = value;
        });
      },
      onPanResponderMove: (_evt, gesture) => {
        const travel = bottomPlayerTravelRef.current;
        const next = Math.max(0, Math.min(travel, bottomPlayerDragStartRef.current + gesture.dy));
        bottomPlayerTranslateYRef.current = next;
        bottomPlayerTranslateY.setValue(next);
      },
      onPanResponderRelease: (_evt, gesture) => {
        const travel = bottomPlayerTravelRef.current;
        const current = bottomPlayerTranslateYRef.current;
        const expandByVelocity = gesture.vy < -0.24;
        const collapseByVelocity = gesture.vy > 0.24;
        const expandByPosition = current < travel * 0.45;
        const shouldExpand = collapseByVelocity ? false : expandByVelocity ? true : expandByPosition;
        animateBottomPlayer(shouldExpand);
      },
      onPanResponderTerminationRequest: () => true,
      onPanResponderTerminate: () => {
        const travel = bottomPlayerTravelRef.current;
        animateBottomPlayer(bottomPlayerTranslateYRef.current < travel * 0.5);
      },
    }),
    [animateBottomPlayer, bottomPlayerTranslateY],
  );

  const stopAudio = useCallback(async () => {
    playRequestIdRef.current += 1;

    const playersToStop = new Set<AudioPlayer>(allPlayersRef.current);
    if (soundRef.current) playersToStop.add(soundRef.current);
    allPlayersRef.current.clear();

    const webAudiosToStop = new Set<any>(allWebAudiosRef.current);
    if (webAudioRef.current) webAudiosToStop.add(webAudioRef.current);
    allWebAudiosRef.current.clear();

    soundRef.current = null;
    webAudioRef.current = null;

    for (const player of playersToStop) {
      try {
        player.pause();
      } catch {
        // Ignore pause failures; we still must dispose the player.
      }

      try {
        player.remove();
      } catch {
        // Disposal errors should not block UI flow.
      }
    }

    for (const webAudio of webAudiosToStop) {
      try {
        webAudio.pause();
      } catch {
        // Ignore pause failures for web audio.
      }

      try {
        webAudio.currentTime = 0;
      } catch {
        // Some streams don't support setting current time.
      }

      try {
        webAudio.src = '';
        if (typeof webAudio.load === 'function') webAudio.load();
      } catch {
        // Ignore web cleanup failures.
      }
    }

    playbackStartedAtRef.current = null;
    playbackPositionSecRef.current = 0;
    playbackDurationSecRef.current = 0;
    timeshiftSecRef.current = 0;
    setPlaybackPositionSec(0);
    setPlaybackDurationSec(0);
    setSeekDraftSec(null);
    setTimeshiftDraftSec(null);
    setTimeshiftSec(0);
    setAudioPlaying(false);
    setAudioPaused(false);
    setAudioLoading(false);
  }, []);

  const ensurePrayerAudioUnlocked = useCallback((): boolean => true, []);

  const pauseActiveAudio = useCallback(async () => {
    if ((!soundRef.current && !webAudioRef.current) || audioLoading) return;

    try {
      if (webAudioRef.current) {
        webAudioRef.current.pause();
      }
      if (soundRef.current) {
        soundRef.current.pause();
      }
      setAudioPlaying(false);
      setAudioPaused(true);
      setAudioLoading(false);
    } catch {
      setRewindNotice('Unable to pause right now. Please try again.');
    }
  }, [audioLoading]);

  const resumeActiveAudio = useCallback(async () => {
    if ((!soundRef.current && !webAudioRef.current) || audioLoading) return;
    if (!ensurePrayerAudioUnlocked()) return;

    try {
      if (webAudioRef.current) {
        const resumeResult = webAudioRef.current.play();
        if (resumeResult && typeof resumeResult.then === 'function') {
          await resumeResult;
        }
      }
      if (soundRef.current) {
        soundRef.current.play();
      }
      setAudioPaused(false);
      setAudioPlaying(true);
      setAudioLoading(false);
      setRewindNotice(null);
    } catch {
      setRewindNotice('We could not resume. Please tap Play again.');
    }
  }, [audioLoading, ensurePrayerAudioUnlocked]);

  const togglePlaybackFromNotification = useCallback(async () => {
    if (audioLoading) return;

    if (audioPaused) {
      await resumeActiveAudio();
      return;
    }

    if (audioPlaying) {
      await pauseActiveAudio();
      return;
    }
  }, [audioLoading, audioPaused, audioPlaying, pauseActiveAudio, resumeActiveAudio]);

  useEffect(() => {
    registerStreamPlaybackActionHandler({
      togglePlayPause: () => togglePlaybackFromNotification(),
      stopPlayback: () => stopAudio(),
    });

    return () => {
      registerStreamPlaybackActionHandler(null);
    };
  }, [stopAudio, togglePlaybackFromNotification]);

  const playUrl = useCallback(async (
    source: AudioSource,
    options?: { retries?: number; connectTimeoutMs?: number },
  ) => {
    if (!ensurePrayerAudioUnlocked()) return;

    const requestId = ++playRequestIdRef.current;

    const cleanupWebAudio = (audio: any) => {
      allWebAudiosRef.current.delete(audio);
      if (webAudioRef.current === audio) {
        webAudioRef.current = null;
      }

      try {
        audio.pause();
      } catch {
        // Ignore pause failures for web audio cleanup.
      }

      try {
        audio.src = '';
        if (typeof audio.load === 'function') audio.load();
      } catch {
        // Ignore source cleanup failures.
      }
    };

    const cleanupPlayer = (player: AudioPlayer) => {
      allPlayersRef.current.delete(player);
      if (soundRef.current === player) {
        soundRef.current = null;
      }

      try {
        player.pause();
      } catch {
        // Ignore pause failures.
      }

      try {
        void player.seekTo(0).catch(() => {});
      } catch {
        // Ignore seek failures.
      }

      try {
        player.remove();
      } catch {
        // Ignore removal failures.
      }
    };

    const maxAttempts = Math.max(1, options?.retries ?? 1);
    const connectTimeoutMs = options?.connectTimeoutMs ?? 2500;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      let connected = false;

      try {
        setAudioLoading(true);
        setAudioPlaying(true);
        setAudioPaused(false);
        playbackStartedAtRef.current = Date.now();
        playbackPositionSecRef.current = 0;
        playbackDurationSecRef.current = 0;
        timeshiftSecRef.current = 0;
        setPlaybackPositionSec(0);
        setPlaybackDurationSec(0);
        setSeekDraftSec(null);
        setTimeshiftDraftSec(null);
        setTimeshiftSec(0);

        const url = await resolveAudioSourceUri(source);
        if (requestId !== playRequestIdRef.current) return;

        if (Platform.OS === 'web') {
          const AudioCtor = (globalThis as { Audio?: new (src?: string) => any }).Audio;
          if (!AudioCtor) {
            throw new Error('web-audio-not-supported');
          }

          const audio = new AudioCtor(url);
          if (requestId !== playRequestIdRef.current) {
            cleanupWebAudio(audio);
            return;
          }

          webAudioRef.current = audio;
          allWebAudiosRef.current.add(audio);

          audio.preload = 'none';
          audio.playsInline = true;

          audio.ontimeupdate = () => {
            if (webAudioRef.current !== audio) return;
            const currentTime = audio.currentTime;
            if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
              updatePlaybackPosition(currentTime);
            }

            const duration = audio.duration;
            if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
              updatePlaybackDuration(duration);
            }
          };

          audio.onloadedmetadata = () => {
            if (webAudioRef.current !== audio) return;
            const duration = audio.duration;
            if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
              updatePlaybackDuration(duration);
            }
          };

          audio.onplaying = () => {
            if (webAudioRef.current !== audio) return;
            connected = true;
            setAudioPaused(false);
            setAudioLoading(false);
          };

          audio.oncanplay = () => {
            if (webAudioRef.current !== audio) return;
            connected = true;
            setAudioPaused(false);
            setAudioLoading(false);
          };

          audio.onended = () => {
            allWebAudiosRef.current.delete(audio);
            if (webAudioRef.current !== audio) return;

            const activeStation = activeStationIdRef.current;
            if (repeatEnabledRef.current) {
              if (
                activeStation === 'hadr'
                && !autoAdvanceLockRef.current
                && typeof playingHadrJuzRef.current === 'number'
              ) {
                const replayJuz = playHadrJuzRef.current;
                const sameJuz = playingHadrJuzRef.current;
                if (replayJuz) {
                  autoAdvanceLockRef.current = true;
                  setTimeout(() => {
                    replayJuz(sameJuz, { promptDownload: false })
                      .catch(() => {})
                      .finally(() => {
                        autoAdvanceLockRef.current = false;
                      });
                  }, 140);
                  return;
                }
              }

              if (
                surahTemplateStationIdsRef.current.has(activeStation)
                && !autoAdvanceLockRef.current
                && typeof playingSurahRef.current === 'number'
              ) {
                const replaySurah = playSurahTrackRef.current;
                const sameSurah = playingSurahRef.current;
                if (replaySurah) {
                  autoAdvanceLockRef.current = true;
                  setTimeout(() => {
                    replaySurah(activeStation, sameSurah)
                      .catch(() => {})
                      .finally(() => {
                        autoAdvanceLockRef.current = false;
                      });
                  }, 140);
                  return;
                }
              }
            }

            if (
              activeStation === 'hadr'
              && !autoAdvanceLockRef.current
              && typeof playingHadrJuzRef.current === 'number'
            ) {
              const playNextJuz = playHadrJuzRef.current;
              const nextJuz = getNextJuzNumber(playingHadrJuzRef.current);
              if (playNextJuz) {
                autoAdvanceLockRef.current = true;
                setTimeout(() => {
                  playNextJuz(nextJuz, { promptDownload: false })
                    .catch(() => {})
                    .finally(() => {
                      autoAdvanceLockRef.current = false;
                    });
                }, 140);
                return;
              }
            }

            if (
              surahTemplateStationIdsRef.current.has(activeStation)
              && !autoAdvanceLockRef.current
              && typeof playingSurahRef.current === 'number'
            ) {
              const playNextSurah = playSurahTrackRef.current;
              const nextSurah = getNextSurahNumber(playingSurahRef.current);
              if (playNextSurah) {
                autoAdvanceLockRef.current = true;
                setTimeout(() => {
                  playNextSurah(activeStation, nextSurah)
                    .catch(() => {})
                    .finally(() => {
                      autoAdvanceLockRef.current = false;
                    });
                }, 140);
                return;
              }
            }

            playbackStartedAtRef.current = null;
            playbackPositionSecRef.current = 0;
            playbackDurationSecRef.current = 0;
            setPlaybackPositionSec(0);
            setPlaybackDurationSec(0);
            setSeekDraftSec(null);
            setTimeshiftDraftSec(null);
            setAudioPlaying(false);
            setAudioPaused(false);
            setAudioLoading(false);
          };

          const playResult = audio.play();
          if (playResult && typeof playResult.then === 'function') {
            await playResult;
          }

          await new Promise((resolve) => setTimeout(resolve, connectTimeoutMs));

          if (requestId !== playRequestIdRef.current) {
            cleanupWebAudio(audio);
            return;
          }

          if (!connected) {
            cleanupWebAudio(audio);
            throw new Error('connect-timeout');
          }

          setTimeout(() => {
            if (requestId === playRequestIdRef.current) {
              setAudioLoading(false);
            }
          }, 1200);

          setRewindNotice(null);

          return;
        }

        if (!audioModeReadyRef.current) {
          await setAudioModeAsync({
            allowsRecording: false,
            shouldPlayInBackground: true,
            playsInSilentMode: true,
            shouldRouteThroughEarpiece: false,
            interruptionModeAndroid: 'doNotMix',
          });
          audioModeReadyRef.current = true;
        }

        if (requestId !== playRequestIdRef.current) return;

        if (Platform.OS === 'android') {
          await new Promise((resolve) => setTimeout(resolve, ANDROID_PLAYER_BOOTSTRAP_DELAY_MS));
        }

        if (requestId !== playRequestIdRef.current) return;

        const player = createAudioPlayer({ uri: url }, { updateInterval: 250 });
        if (requestId !== playRequestIdRef.current) {
          cleanupPlayer(player);
          return;
        }

        soundRef.current = player;
        allPlayersRef.current.add(player);

        player.addListener('playbackStatusUpdate', (status) => {
          if (soundRef.current !== player) return;

          const currentTime = (status as { currentTime?: number }).currentTime;
          const duration = (status as { duration?: number }).duration;

          if (typeof duration === 'number' && Number.isFinite(duration) && duration > 0) {
            updatePlaybackDuration(duration);
          }

          if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
            updatePlaybackPosition(currentTime);
          } else if (playbackStartedAtRef.current && status.playing) {
            updatePlaybackPosition((Date.now() - playbackStartedAtRef.current) / 1000);
          }

          if (status.isLoaded && (status.playing || status.isBuffering)) {
            connected = true;
            setAudioPaused(false);
            setAudioLoading(false);
          }

          if (status.didJustFinish) {
            allPlayersRef.current.delete(player);
            const activeStation = activeStationIdRef.current;
            if (repeatEnabledRef.current) {
              if (
                activeStation === 'hadr'
                && !autoAdvanceLockRef.current
                && typeof playingHadrJuzRef.current === 'number'
              ) {
                const replayJuz = playHadrJuzRef.current;
                const sameJuz = playingHadrJuzRef.current;
                if (replayJuz) {
                  autoAdvanceLockRef.current = true;
                  setTimeout(() => {
                    replayJuz(sameJuz, { promptDownload: false })
                      .catch(() => {})
                      .finally(() => {
                        autoAdvanceLockRef.current = false;
                      });
                  }, 140);
                  return;
                }
              }

              if (
                surahTemplateStationIdsRef.current.has(activeStation)
                && !autoAdvanceLockRef.current
                && typeof playingSurahRef.current === 'number'
              ) {
                const replaySurah = playSurahTrackRef.current;
                const sameSurah = playingSurahRef.current;
                if (replaySurah) {
                  autoAdvanceLockRef.current = true;
                  setTimeout(() => {
                    replaySurah(activeStation, sameSurah)
                      .catch(() => {})
                      .finally(() => {
                        autoAdvanceLockRef.current = false;
                      });
                  }, 140);
                  return;
                }
              }
            }

            if (
              activeStation === 'hadr'
              && !autoAdvanceLockRef.current
              && typeof playingHadrJuzRef.current === 'number'
            ) {
              const playNextJuz = playHadrJuzRef.current;
              const nextJuz = getNextJuzNumber(playingHadrJuzRef.current);
              if (playNextJuz) {
                autoAdvanceLockRef.current = true;
                setTimeout(() => {
                  playNextJuz(nextJuz, { promptDownload: false })
                    .catch(() => {})
                    .finally(() => {
                      autoAdvanceLockRef.current = false;
                    });
                }, 140);
                return;
              }
            }

            if (
              surahTemplateStationIdsRef.current.has(activeStation)
              && !autoAdvanceLockRef.current
              && typeof playingSurahRef.current === 'number'
            ) {
              const playNextSurah = playSurahTrackRef.current;
              const nextSurah = getNextSurahNumber(playingSurahRef.current);
              if (playNextSurah) {
                autoAdvanceLockRef.current = true;
                setTimeout(() => {
                  playNextSurah(activeStation, nextSurah)
                    .catch(() => {})
                    .finally(() => {
                      autoAdvanceLockRef.current = false;
                    });
                }, 140);
                return;
              }
            }

            playbackStartedAtRef.current = null;
            playbackPositionSecRef.current = 0;
            playbackDurationSecRef.current = 0;
            setPlaybackPositionSec(0);
            setPlaybackDurationSec(0);
            setSeekDraftSec(null);
            setTimeshiftDraftSec(null);
            setAudioPlaying(false);
            setAudioPaused(false);
            setAudioLoading(false);
          }
        });

        player.play();

        await new Promise((resolve) => setTimeout(resolve, connectTimeoutMs));

        if (requestId !== playRequestIdRef.current) {
          cleanupPlayer(player);
          return;
        }

        if (!connected) {
          cleanupPlayer(player);
          throw new Error('connect-timeout');
        }

        setTimeout(() => {
          if (requestId === playRequestIdRef.current) {
            setAudioLoading(false);
          }
        }, 2200);

        setRewindNotice(null);

        return;
      } catch {
        if (requestId !== playRequestIdRef.current) {
          return;
        }

        const hasMoreAttempts = attempt < maxAttempts;
        if (!hasMoreAttempts) {
          setAudioLoading(false);
          setAudioPlaying(false);
          setAudioPaused(false);
          setRewindNotice('Unable to play this station in-app right now. Please try again in a moment.');
          return;
        }
      }
    }
  }, [ensurePrayerAudioUnlocked, updatePlaybackDuration, updatePlaybackPosition]);

  const playSurahTrack = useCallback(
    async (stationId: string, surah: number) => {
      const station = radioStreams.find((item) => item.id === stationId);
      if (!station) return;

      if (soundRef.current || webAudioRef.current || allPlayersRef.current.size || allWebAudiosRef.current.size) {
        await stopAudio();
      }

      const normalizedSurah = Math.max(1, Math.min(114, Math.round(surah)));
      setActiveStationId(stationId);
      setPlayingHadrJuz(null);
      setHadrOpen(false);
      setPlayingSurah(normalizedSurah);
      setSelectedSurahByStation((prev) => ({ ...prev, [stationId]: normalizedSurah }));

      const source = buildSurahTrackUrl(station.url, normalizedSurah);
      await playUrl(source, { retries: 1, connectTimeoutMs: 2200 });
    },
    [playUrl, radioStreams, stopAudio],
  );

  useEffect(() => {
    playSurahTrackRef.current = playSurahTrack;
  }, [playSurahTrack]);

  const playRandomSurahForStation = useCallback(async (stationId: string) => {
    const currentSurah = selectedSurahByStation[stationId]
      ?? (activeStationIdRef.current === stationId ? playingSurahRef.current : null)
      ?? 1;
    const candidatePool = SURAH_LIST.length > 1
      ? SURAH_LIST.filter((item) => item.num !== currentSurah)
      : SURAH_LIST;
    const randomSurah = candidatePool[Math.floor(Math.random() * candidatePool.length)]?.num ?? 1;
    await playSurahTrack(stationId, randomSurah);
  }, [playSurahTrack, selectedSurahByStation]);

  const playStation = useCallback(
    async (stationId: StreamId) => {
      const stream = radioStreams.find((item) => item.id === stationId);
      if (!stream) return;

      const isSurahTemplate = surahTemplateStationIds.has(stationId);

      const tappingSame = activeStationId === stationId;
      if (tappingSame && (audioPlaying || audioLoading || soundRef.current || webAudioRef.current)) {
        await stopAudio();
        if (stationId === 'hadr') {
          setPlayingHadrJuz(null);
        }
        if (isSurahTemplate) {
          setPlayingSurah(null);
        }
        return;
      }

      if (isSurahTemplate) {
        const surahToPlay = selectedSurahByStation[stationId] ?? playingSurahRef.current ?? 1;
        await playSurahTrack(stationId, surahToPlay);
        return;
      }

      if (soundRef.current || webAudioRef.current || allPlayersRef.current.size || allWebAudiosRef.current.size) {
        await stopAudio();
      }

      setActiveStationId(stationId);
      setPlayingHadrJuz(null);
      setPlayingSurah(null);
      setHadrOpen(false);

      const isQiraat = stationId === 'qiraat';
      let source: AudioSource = stream.url;
      let retries = 1;
      let connectTimeoutMs = 2500;

      if (isQiraat) {
        source = buildQiraatTrackUrl(stream.url, qiraatQariPath, qiraatTrackFile);
        retries = 2;
        connectTimeoutMs = 1800;
      }

      await playUrl(source, {
        retries,
        connectTimeoutMs,
      });
    },
    [activeStationId, audioLoading, audioPlaying, playSurahTrack, playUrl, qiraatQariPath, qiraatTrackFile, radioStreams, selectedSurahByStation, stopAudio, surahTemplateStationIds],
  );

  const playHadrJuz = useCallback(
    async (juz: number, options?: { closeSheet?: boolean; promptDownload?: boolean }) => {
      const hadr = radioStreams.find((item) => item.id === 'hadr');
      if (!hadr) return;

      const normalizedJuz = Math.max(1, Math.min(30, Math.round(juz)));
      const hadrTrack = HADR_JUZ_TRACKS[normalizedJuz];
      if (!hadrTrack) {
        setRewindNotice(`Juz ${normalizedJuz} audio is currently unavailable.`);
        return;
      }

      const sourceToPlay = await resolveHadrPlaybackSource(normalizedJuz, hadrTrack, {
        promptDownload: options?.promptDownload,
      });
      if (!sourceToPlay) {
        setRewindNotice(`Playback cancelled for Juz ${normalizedJuz}.`);
        return;
      }

      if (soundRef.current || webAudioRef.current || allPlayersRef.current.size || allWebAudiosRef.current.size) {
        await stopAudio();
      }

      setActiveStationId('hadr');
      setPlayingHadrJuz(normalizedJuz);
      setSelectedHadrJuz(normalizedJuz);

      if (options?.closeSheet ?? false) {
        setHadrOpen(false);
      }

      await playUrl(sourceToPlay, { retries: 1, connectTimeoutMs: 2200 });

      const nextTrack = HADR_JUZ_TRACKS[getNextJuzNumber(normalizedJuz)];
      if (typeof nextTrack === 'number') {
        const nextAsset = Asset.fromModule(nextTrack);
        if (!nextAsset.localUri) {
          void nextAsset.downloadAsync().catch(() => {});
        }
      }
    },
    [playUrl, radioStreams, resolveHadrPlaybackSource, stopAudio],
  );

  const playRandomHadrJuz = useCallback(async (options?: { closeSheet?: boolean }) => {
    const availableJuz = Array.from({ length: 30 }, (_, index) => index + 1)
      .filter((juz) => Boolean(HADR_JUZ_TRACKS[juz]));

    if (!availableJuz.length) {
      setRewindNotice('No Hadr Juz audio is currently available.');
      return;
    }

    const currentJuz = playingHadrJuzRef.current ?? selectedHadrJuz;
    const candidatePool = availableJuz.length > 1
      ? availableJuz.filter((juz) => juz !== currentJuz)
      : availableJuz;
    const randomJuz = candidatePool[Math.floor(Math.random() * candidatePool.length)];
    await playHadrJuz(randomJuz, options);
  }, [playHadrJuz, selectedHadrJuz]);

  useEffect(() => {
    playHadrJuzRef.current = (juz: number, options?: { closeSheet?: boolean; promptDownload?: boolean }) => playHadrJuz(juz, options);
  }, [playHadrJuz]);

  const playPreviousFromPlayer = useCallback(async () => {
    if (audioLoading) return;

    const currentStationId = activeStationIdRef.current;

    if (currentStationId === 'hadr') {
      const currentJuz = playingHadrJuzRef.current ?? selectedHadrJuz;
      const previousJuz = getPreviousJuzNumber(currentJuz);
      await playHadrJuz(previousJuz, { closeSheet: true });
      return;
    }

    if (surahTemplateStationIdsRef.current.has(currentStationId)) {
      const currentSurah = playingSurahRef.current ?? selectedSurahByStation[currentStationId] ?? 1;
      const previousSurah = getPreviousSurahNumber(currentSurah);
      const playSurah = playSurahTrackRef.current;
      if (playSurah) {
        await playSurah(currentStationId, previousSurah);
      }
      return;
    }

    const currentIndex = radioStreams.findIndex((item) => item.id === currentStationId);
    if (currentIndex < 0 || radioStreams.length === 0) return;

    const previousStation = radioStreams[(currentIndex - 1 + radioStreams.length) % radioStreams.length];
    await playStation(previousStation.id as StreamId);
  }, [audioLoading, playHadrJuz, playStation, radioStreams, selectedHadrJuz, selectedSurahByStation]);

  const playNextFromPlayer = useCallback(async () => {
    if (audioLoading) return;

    const currentStationId = activeStationIdRef.current;

    if (currentStationId === 'hadr') {
      const currentJuz = playingHadrJuzRef.current ?? selectedHadrJuz;
      const nextJuz = getNextJuzNumber(currentJuz);
      await playHadrJuz(nextJuz, { closeSheet: true });
      return;
    }

    if (surahTemplateStationIdsRef.current.has(currentStationId)) {
      const currentSurah = playingSurahRef.current ?? selectedSurahByStation[currentStationId] ?? 1;
      const nextSurah = getNextSurahNumber(currentSurah);
      const playSurah = playSurahTrackRef.current;
      if (playSurah) {
        await playSurah(currentStationId, nextSurah);
      }
      return;
    }

    const currentIndex = radioStreams.findIndex((item) => item.id === currentStationId);
    if (currentIndex < 0 || radioStreams.length === 0) return;

    const nextStation = radioStreams[(currentIndex + 1) % radioStreams.length];
    await playStation(nextStation.id as StreamId);
  }, [audioLoading, playHadrJuz, playStation, radioStreams, selectedHadrJuz, selectedSurahByStation]);

  useEffect(() => {
    if (!autoPlayOnMount || autoplayAttempted.current) return;
    autoplayAttempted.current = true;

    const id = setTimeout(() => {
      playStation('masjid').catch(() => {});
    }, 300);

    return () => clearTimeout(id);
  }, [autoPlayOnMount, playStation]);

  useEffect(() => {
    if (notificationAutoplayFlag !== '1') return;

    const intentId = notificationAutoplayIntentId ?? 'live-notification';
    if (handledNotificationAutoplayIntentRef.current === intentId) return;
    handledNotificationAutoplayIntentRef.current = intentId;

    let cancelled = false;
    let playTimer: ReturnType<typeof setTimeout> | null = null;

    void (async () => {
      const latest = await refreshJmnLiveStatus().catch(() => null);
      if (cancelled || !latest?.isLive) return;
      if (audioPlaying || audioLoading || soundRef.current || webAudioRef.current) return;

      autoplayAttempted.current = true;
      playTimer = setTimeout(() => {
        if (cancelled) return;
        playStation('masjid').catch(() => {});
      }, 300);
    })();

    return () => {
      cancelled = true;
      if (playTimer) {
        clearTimeout(playTimer);
      }
    };
  }, [audioLoading, audioPlaying, notificationAutoplayFlag, notificationAutoplayIntentId, playStation]);

  const onPullRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const latest = await refreshJmnLiveStatus();
      const hasActiveAudio = audioPlaying || audioLoading || !!soundRef.current || !!webAudioRef.current;
      const isMasjidPlaying = activeStationIdRef.current === 'masjid';

      if (isMasjidPlaying && hasActiveAudio && !latest.isLive) {
        await stopAudio();
        setRewindNotice('Live stream is currently offline. Playback stopped.');
      }
    } finally {
      setRefreshing(false);
    }
  }, [audioLoading, audioPlaying, stopAudio]);

  const resyncActiveStreamToLive = useCallback(async (notice?: string) => {
    if ((!soundRef.current && !webAudioRef.current) || (!audioPlaying && !audioLoading && !audioPaused)) return;

    const activeStream = radioStreams.find((item) => item.id === activeStationId);
    if (!activeStream) return;

    let targetSource: AudioSource = activeStream.url;
    let retries = 1;
    let connectTimeoutMs = 2200;

    if (activeStationId === 'qiraat') {
      retries = 2;
      connectTimeoutMs = 1800;
      targetSource = buildQiraatTrackUrl(activeStream.url, qiraatQariPath, qiraatTrackFile);
    }

    if (surahTemplateStationIds.has(activeStationId)) {
      const surah = playingSurah ?? 1;
      targetSource = buildSurahTrackUrl(activeStream.url, surah);
      retries = 1;
      connectTimeoutMs = 2200;
    }

    if (activeStationId === 'hadr') {
      const hadrTrack = HADR_JUZ_TRACKS[playingHadrJuz ?? selectedHadrJuz];
      if (!hadrTrack) {
        setRewindNotice(`Juz ${playingHadrJuz ?? selectedHadrJuz} audio is currently unavailable.`);
        return;
      }
      targetSource = hadrTrack;
    }

    await stopAudio();
    await playUrl(targetSource, { retries, connectTimeoutMs });
    timeshiftSecRef.current = 0;
    setTimeshiftSec(0);
    setRewindNotice(notice ?? 'Resynced to current live position.');
  }, [activeStationId, audioLoading, audioPaused, audioPlaying, playUrl, playingHadrJuz, playingSurah, qiraatQariPath, qiraatTrackFile, radioStreams, selectedHadrJuz, stopAudio, surahTemplateStationIds]);

  const readCurrentPlaybackTime = useCallback(() => {
    const webTime = webAudioRef.current?.currentTime;
    if (typeof webTime === 'number' && Number.isFinite(webTime) && webTime >= 0) {
      updatePlaybackPosition(webTime);
      return webTime;
    }

    const liveValue = soundRef.current?.currentTime;
    if (typeof liveValue === 'number' && Number.isFinite(liveValue) && liveValue >= 0) {
      updatePlaybackPosition(liveValue);
      return liveValue;
    }
    return Math.max(0, playbackPositionSecRef.current);
  }, [updatePlaybackPosition]);

  const readCurrentPlaybackDuration = useCallback(() => {
    const webDuration = webAudioRef.current?.duration;
    if (typeof webDuration === 'number' && Number.isFinite(webDuration) && webDuration > 0) {
      updatePlaybackDuration(webDuration);
      return webDuration;
    }

    const nativeDuration = (soundRef.current as { duration?: number } | null)?.duration;
    if (typeof nativeDuration === 'number' && Number.isFinite(nativeDuration) && nativeDuration > 0) {
      updatePlaybackDuration(nativeDuration);
      return nativeDuration;
    }

    return Math.max(0, playbackDurationSecRef.current);
  }, [updatePlaybackDuration]);

  const seekActiveStreamToPosition = useCallback(async (targetSec: number) => {
    seekQueueRef.current = seekQueueRef.current.then(async () => {
      if ((!soundRef.current && !webAudioRef.current) || (!audioPlaying && !audioPaused)) return;

      const player = soundRef.current;
      const webAudio = webAudioRef.current;
      const before = readCurrentPlaybackTime();
      const knownDuration = readCurrentPlaybackDuration();
      const boundedTarget = knownDuration > 0
        ? Math.max(0, Math.min(knownDuration, targetSec))
        : Math.max(0, targetSec);

      if (Math.abs(boundedTarget - before) < SEEK_EPSILON_SEC) return;

      if (webAudio) {
        webAudio.currentTime = boundedTarget;
      } else if (player) {
        await player.seekTo(boundedTarget);
      } else {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, REWIND_SEEK_SETTLE_MS));

      const afterRaw = readCurrentPlaybackTime();
      const after = knownDuration > 0
        ? Math.max(0, Math.min(knownDuration, afterRaw))
        : Math.max(0, afterRaw);
      const movedSec = Math.abs(after - before);

      if (movedSec < SEEK_EPSILON_SEC) {
        throw new Error('seek-not-effective');
      }

      updatePlaybackPosition(after);

      if (playbackStartedAtRef.current) {
        playbackStartedAtRef.current = Date.now() - after * 1000;
      }

      const deltaSec = after - before;
      const nextTimeshift = Math.max(0, Math.min(MAX_TIMESHIFT_SEC, timeshiftSecRef.current - deltaSec));
      timeshiftSecRef.current = nextTimeshift;
      setTimeshiftSec(nextTimeshift);
      setRewindNotice(null);
    }).catch(async () => {
      if (activeStationId === 'qiraat') {
        await resyncActiveStreamToLive(
          'This qiraat track does not support seek. It was resynced.',
        );
        return;
      }
      setRewindNotice('Seek is not available on this stream source. Use Resync to jump to current live.');
    }).finally(() => {
      setSeekDraftSec(null);
      setTimeshiftDraftSec(null);
    });

    await seekQueueRef.current;
  }, [activeStationId, audioPaused, audioPlaying, readCurrentPlaybackDuration, readCurrentPlaybackTime, resyncActiveStreamToLive, updatePlaybackPosition]);

  const seekActiveStreamToTimeshift = useCallback(async (targetTimeshiftSec: number) => {
    const desiredTimeshiftSec = Math.max(0, Math.min(MAX_TIMESHIFT_SEC, targetTimeshiftSec));
    const currentPositionSec = readCurrentPlaybackTime();
    const currentTimeshiftSec = Math.max(0, Math.min(MAX_TIMESHIFT_SEC, timeshiftSecRef.current));
    const targetPositionSec = currentPositionSec + (currentTimeshiftSec - desiredTimeshiftSec);
    await seekActiveStreamToPosition(targetPositionSec);
  }, [readCurrentPlaybackTime, seekActiveStreamToPosition]);

  const rewindActiveStreamByTen = useCallback(async () => {
    const current = readCurrentPlaybackTime();
    await seekActiveStreamToPosition(current - REWIND_STEP_SEC);
  }, [readCurrentPlaybackTime, seekActiveStreamToPosition]);

  const forwardActiveStreamByTen = useCallback(async () => {
    const current = readCurrentPlaybackTime();
    await seekActiveStreamToPosition(current + REWIND_STEP_SEC);
  }, [readCurrentPlaybackTime, seekActiveStreamToPosition]);

  const ensureStreamPlaybackNotificationPermission = useCallback(async () => {
    if (Platform.OS === 'web' || EXPO_GO_NOTIFICATIONS_FALLBACK) return false;

    const Notifications = await getNotificationsModule();
    if (!Notifications) return false;

    if (!streamNotificationPermissionReadyRef.current) {
      const current = await Notifications.getPermissionsAsync();
      let finalStatus = current.status;

      if (finalStatus !== 'granted') {
        const requested = await Notifications.requestPermissionsAsync();
        finalStatus = requested.status;
      }

      if (finalStatus !== 'granted') return false;

      if (Platform.OS === 'android') {
        await ensureAndroidStreamPlaybackNotificationChannel();
      }

      streamNotificationPermissionReadyRef.current = true;
    }

    return true;
  }, []);

  const dismissActivePlaybackNotification = useCallback(async () => {
    if (Platform.OS === 'web' || EXPO_GO_NOTIFICATIONS_FALLBACK) return;

    const activeNotificationId = activePlaybackNotificationIdRef.current;
    if (!activeNotificationId) return;

    const Notifications = await getNotificationsModule();
    if (!Notifications) return;

    activePlaybackNotificationIdRef.current = null;
    await Notifications.dismissNotificationAsync(activeNotificationId).catch(() => {});
  }, []);

  const publishPlaybackControlNotification = useCallback(async (
    title: string,
    body: string,
  ) => {
    if (Platform.OS === 'web' || EXPO_GO_NOTIFICATIONS_FALLBACK) return;

    const hasPermission = await ensureStreamPlaybackNotificationPermission();
    if (!hasPermission) return;

    const Notifications = await getNotificationsModule();
    if (!Notifications) return;

    const requestId = ++playbackNotificationRequestIdRef.current;

    const previousId = activePlaybackNotificationIdRef.current;
    if (previousId) {
      await Notifications.dismissNotificationAsync(previousId).catch(() => {});
      activePlaybackNotificationIdRef.current = null;
    }

    if (requestId !== playbackNotificationRequestIdRef.current) return;

    const nextId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: false,
        categoryIdentifier: STREAM_PLAYBACK_NOTIFICATION_CATEGORY_ID,
        data: {
          scope: STREAM_PLAYBACK_NOTIFICATION_SCOPE,
          type: 'stream-playback-controls',
        },
        ...(Platform.OS === 'android'
          ? {
              channelId: STREAM_PLAYBACK_NOTIFICATION_CHANNEL_ID,
              priority: Notifications.AndroidNotificationPriority.DEFAULT,
              autoDismiss: false,
              sticky: true,
            }
          : {}),
      },
      trigger: null,
    });

    if (requestId !== playbackNotificationRequestIdRef.current) {
      await Notifications.dismissNotificationAsync(nextId).catch(() => {});
      return;
    }

    activePlaybackNotificationIdRef.current = nextId;
  }, [ensureStreamPlaybackNotificationPermission]);

  const ensureNotificationPermission = useCallback(async () => {
    if (Platform.OS === 'web') return false;
    if (EXPO_GO_NOTIFICATIONS_FALLBACK) return true;

    const Notifications = await getNotificationsModule();
    if (!Notifications) return false;

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;

    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') return false;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(LIVE_NOTIFICATION_CHANNEL_ID, {
        name: 'JMN Live Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: true,
        vibrationPattern: [0, 250, 150, 250],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        sound: 'default',
      }).catch(() => {});
    }

    return true;
  }, []);

  const toggleNotify = useCallback(async (value: boolean) => {
    if (!value) {
      setNotifyEnabled(false);
      await AsyncStorage.setItem(NOTIF_KEY, 'false');
      return;
    }

    const allowed = await ensureNotificationPermission();
    setNotifyEnabled(allowed);
    await AsyncStorage.setItem(NOTIF_KEY, String(allowed));
  }, [ensureNotificationPermission]);

  const openSurahPickerForStation = useCallback((stationId: string) => {
    setActiveStationId(stationId as StreamId);
    setSelectedSurahStationId(stationId);
    setSurahSearch('');
    setSurahPickerOpen(true);
  }, []);

  const renderStationCard = (station: Station, compact = false) => {
    const isActive = station.id === activeStationId;
    const isPlaying = isActive && audioPlaying;
    const isPaused = isActive && audioPaused;
    const isLoading = isActive && audioLoading;
    const isQiraat = station.id === 'qiraat';
    const isHadr = station.id === 'hadr';
    const isSurahTemplate = isSurahTemplateStation(station);
    const selectedSurahForThisStation = selectedSurahByStation[station.id] ?? 1;
    const selectedSurahCode = String(selectedSurahForThisStation).padStart(3, '0');
    const selectedSurahName = SURAH_NAMES[selectedSurahForThisStation] ?? `Surah ${selectedSurahCode}`;
    const isMasjid = station.id === 'masjid';
    const isRunning = isPlaying || isLoading || isPaused;

    const statusText = isLoading
      ? 'Connecting…'
      : isPaused
      ? isHadr
        ? `Paused Juz ${playingHadrJuz ?? selectedHadrJuz}`
        : isSurahTemplate
        ? `Paused ${SURAH_NAMES[playingSurah ?? selectedSurahForThisStation]}`
        : isQiraat
        ? 'Paused live Quran stream'
        : 'Paused'
      : isPlaying
      ? isHadr
        ? `Playing Juz ${playingHadrJuz ?? selectedHadrJuz}`
        : isSurahTemplate
        ? `Playing ${SURAH_NAMES[playingSurah ?? selectedSurahForThisStation]}`
        : isQiraat
        ? 'Playing live Quran stream'
        : 'Now playing'
      : isHadr
      ? `Juz ${selectedHadrJuz} chosen`
      : isSurahTemplate
      ? `Surah ${SURAH_NAMES[selectedSurahForThisStation]} chosen`
      : isMasjid && !isLive
      ? 'Not live at the moment'
      : station.sublabel;

    const primaryLabel = isSurahTemplate
      ? isRunning
        ? 'Stop'
        : `Play ${selectedSurahName}`
      : isHadr
      ? isRunning
        ? 'Stop'
        : 'Choose Juz'
      : isRunning
      ? 'Stop'
      : 'Play';

    const onPrimaryPress = () => {
      if (isSurahTemplate) {
        if (isRunning) {
          stopAudio().catch(() => {});
          return;
        }
        playStation(station.id as StreamId).catch(() => {});
        return;
      }

      if (isHadr) {
        if (isRunning) {
          stopAudio().catch(() => {});
          return;
        }
        setActiveStationId('hadr');
        setHadrOpen(true);
        return;
      }

      if (!isRunning) {
        setActiveStationId(station.id as StreamId);
        setAudioPlaying(true);
        setAudioPaused(false);
        setAudioLoading(true);
      }

      playStation(station.id as StreamId).catch(() => {});
    };

    return (
      <View
        key={station.id}
        style={[
          styles.stationCard,
          isActive && styles.stationCardActive,
          compact && styles.stationCardCompact,
          compact && { width: qariCardWidth },
          {
            backgroundColor: palette.surface,
            borderColor: isActive ? accentColor : palette.border,
          },
        ]}
      >
        <View style={[styles.stationMediaWrap, compact && styles.stationMediaWrapCompact, isMasjid && styles.stationMediaWrapLogo]}>
          <Image
            source={stationImageSource(station.id)}
            style={isMasjid ? styles.stationLogo : styles.stationMedia}
            contentFit={isMasjid ? 'contain' : 'cover'}
            contentPosition={compact ? 'top' : 'center'}
          />
          {(isPlaying || (isMasjid && isLive)) && <PulsingDot active={isPlaying || isLive} />}
        </View>

        <View style={[styles.stationBody, compact && styles.stationBodyCompact]}>
          <Text style={[styles.stationName, { color: palette.text }]} >
            {station.label}
          </Text>

          <View style={styles.stationStatusRow}>
            <EqualizerBars active={isPlaying || isLoading} color={isActive ? accentColor : palette.textMuted} />
            <Text style={[styles.stationStatus, { color: isActive ? accentColor : palette.textSub }]} numberOfLines={2}>
              {statusText}
            </Text>
          </View>

          <View style={styles.stationActions}>
            <TouchableOpacity
              style={[
                styles.primaryControl,
                {
                  backgroundColor: isRunning ? Colors.error : palette.primary,
                },
              ]}
              onPress={onPrimaryPress}
              activeOpacity={0.85}
              delayPressIn={0}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons
                name={isLoading ? 'hourglass-empty' : isRunning ? 'stop' : 'play-arrow'}
                size={18}
                color="#ffffff"
              />
              <Text style={styles.primaryControlText}>{primaryLabel}</Text>
            </TouchableOpacity>

            {isSurahTemplate && !isRunning ? (
              <View style={styles.secondaryControlRow}>
                <TouchableOpacity
                  style={[
                    styles.secondaryControlWide,
                    styles.secondaryControlHalf,
                    { borderColor: palette.border, backgroundColor: palette.bg },
                  ]}
                  onPress={() => {
                    openSurahPickerForStation(station.id);
                  }}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="search" size={16} color={palette.textSub} />
                  <Text style={[styles.secondaryControlWideText, { color: palette.textSub }]}>Choose Surah</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.secondaryControlWide,
                    styles.secondaryControlHalf,
                    { borderColor: palette.border, backgroundColor: palette.bg },
                  ]}
                  onPress={() => {
                    playRandomSurahForStation(station.id).catch(() => {});
                  }}
                  activeOpacity={0.85}
                >
                  <MaterialIcons name="shuffle" size={16} color={palette.textSub} />
                  <Text style={[styles.secondaryControlWideText, { color: palette.textSub }]}>Random</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>

          {isHadr || isSurahTemplate ? (
            <Text style={[styles.autoNextText, { color: palette.textSub }]}>{isHadr ? 'The next Juz plays by itself.' : 'The next Surah plays by itself.'}</Text>
          ) : null}

          {isMasjid ? (
            <View>
              <View style={[styles.notifyRow, { borderTopColor: palette.border }]}>
                <MaterialIcons
                  name="notifications"
                  size={16}
                  color={notifyEnabled ? accentColor : palette.textMuted}
                />
                <Text style={[styles.notifyLabel, { color: palette.textSub }]}>Notify me when we go live</Text>
                <Switch accessibilityLabel="Notify me when we go live" night={nightMode} onValueChange={toggleNotify} value={notifyEnabled} />
              </View>
              {EXPO_GO_NOTIFICATIONS_FALLBACK ? (
                <Text style={[styles.notifyHint, { color: palette.textMuted }]}>Expo Go SDK 53+ uses in-app alerts. Use a development build for system notifications.</Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  const renderStations = () => {
    return (
      <View style={styles.stationStack}>
        {masjidStation ? renderStationCard(masjidStation) : null}

        {qariStations.length ? (
          <View style={styles.stationGroupCard}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, styles.railTitle, nightMode && { color: palette.text }]}>Quran reciters</Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[
                styles.qariRailContent,
              ]}
            >
              {qariStations.map((station) => renderStationCard(station, true))}
            </ScrollView>
          </View>
        ) : null}

        {otherStations.length ? (
          <View style={styles.otherStreamsWrap}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, nightMode && { color: palette.text }]}>More Quran</Text>
            <View style={styles.otherStreamsStack}>
              {otherStations.map((station) => renderStationCard(station))}
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  const activeStation = radioStreams.find((station) => station.id === activeStationId);
  const activeStationIsSurahTemplate = activeStation ? isSurahTemplateStation(activeStation) : false;
  const activeStationIsHadr = activeStation?.id === 'hadr';
  const activeStationIsRunning = audioPlaying || audioPaused || audioLoading;
  const activeSurahForControls = activeStation && activeStationIsSurahTemplate
    ? selectedSurahByStation[activeStation.id] ?? 1
    : 1;
  const activeSurahCode = String(activeSurahForControls).padStart(3, '0');
  const activeSurahName = SURAH_NAMES[activeSurahForControls] ?? `Surah ${activeSurahCode}`;
  const controlsStatusText = audioLoading
    ? 'Connecting...'
    : audioPaused
    ? 'Paused'
    : audioPlaying
    ? 'Playing'
    : 'Ready';
  const activeStationMetaText = activeStationIsSurahTemplate
    ? `Surah: ${activeSurahName}`
    : activeStationIsHadr
    ? `Juz ${playingHadrJuz ?? selectedHadrJuz}`
    : activeStation?.sublabel ?? 'No station selected';

  const controlsCanSeek = Boolean(soundRef.current || webAudioRef.current) && (audioPlaying || audioPaused);
  const controlsDurationSeekEnabled = controlsCanSeek && playbackDurationSec > 0;
  const controlsTimeshiftSeekEnabled = controlsCanSeek && !controlsDurationSeekEnabled;
  const controlsCurrentSec = controlsDurationSeekEnabled
    ? Math.max(0, Math.min(playbackDurationSec, playbackPositionSec))
    : Math.max(0, playbackPositionSec);
  const controlsSeekDisplaySec = typeof seekDraftSec === 'number'
    ? Math.max(
      0,
      Math.min(controlsDurationSeekEnabled ? playbackDurationSec : controlsCurrentSec + REWIND_STEP_SEC, seekDraftSec),
    )
    : controlsCurrentSec;
  const controlsTimeshiftDisplaySec = typeof timeshiftDraftSec === 'number'
    ? Math.max(0, Math.min(MAX_TIMESHIFT_SEC, timeshiftDraftSec))
    : Math.max(0, Math.min(MAX_TIMESHIFT_SEC, timeshiftSec));
  const simpleBottomPlayer = true;
  const bottomPlayerBg = Colors.forestDeep;
  const bottomPlayerBorder = Colors.gold;
  const bottomPlayerSubText = '#d6e2dc';
  const bottomPlayerIcon = '#ffffff';
  const bottomPlayerMainActionBg = Colors.goldButton;
  const bottomPlayerStreamName = activeStation?.label ?? 'Station';
  const bottomPlayerNowPlayingDetail = audioLoading
    ? 'Connecting…'
    : activeStationIsSurahTemplate
    ? `${controlsStatusText}: ${activeSurahName}`
    : activeStationIsHadr
    ? `${controlsStatusText}: Juz ${playingHadrJuz ?? selectedHadrJuz}`
    : controlsStatusText;
  const bottomPlayerRightTimeLabel = controlsDurationSeekEnabled
    ? formatPlaybackClock(playbackDurationSec)
    : controlsTimeshiftDisplaySec >= 1
    ? `-${Math.round(controlsTimeshiftDisplaySec)}s`
    : 'Live';

  useEffect(() => {
    if (!activeStation || !activeStationIsRunning) {
      void dismissActivePlaybackNotification();
      return;
    }

    const playbackBody = activeStationIsSurahTemplate
      ? `${controlsStatusText}: ${activeSurahName}`
      : activeStationIsHadr
      ? `${controlsStatusText}: Juz ${playingHadrJuz ?? selectedHadrJuz}`
      : `${controlsStatusText}: ${activeStationMetaText}`;

    void publishPlaybackControlNotification(activeStation.label, playbackBody);
  }, [
    activeStation,
    activeStationIsHadr,
    activeStationIsRunning,
    activeStationIsSurahTemplate,
    activeStationMetaText,
    activeSurahName,
    controlsStatusText,
    dismissActivePlaybackNotification,
    playingHadrJuz,
    publishPlaybackControlNotification,
    selectedHadrJuz,
  ]);

  useEffect(() => {
    return () => {
      void dismissActivePlaybackNotification();
    };
  }, [dismissActivePlaybackNotification]);

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: palette.bg }]}>
      <ScreenHeader night={nightMode} title="Listen live">
        {isLive ? (
          <View style={styles.headerLivePill}>
            <View style={styles.headerLiveDot} />
            <Text maxFontSizeMultiplier={1.2} style={styles.headerLiveText}>Live now</Text>
          </View>
        ) : null}
      </ScreenHeader>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullRefresh}
            tintColor={palette.primary}
          />
        }
      >
        <Segments
          night={nightMode}
          onChange={(value) => { if (value === 'youtube') router.push('/youtube-live'); }}
          options={[{ value: 'radio', label: 'Radio' }, { value: 'youtube', label: 'YouTube' }]}
          value="radio"
        />

        <Animated.View
          style={{
            opacity: revealAnim.interpolate({ inputRange: [0, 0.82, 1], outputRange: [0, 0, 1] }),
            transform: [{ translateY: revealAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }],
          }}
        >
          {renderStations()}
        </Animated.View>

        {rewindNotice ? (
          <View style={[styles.infoCard, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}> 
            <MaterialIcons name="info-outline" size={16} color={accentColor} />
            <Text style={[styles.infoText, { color: palette.textSub }]}>{rewindNotice}</Text>
          </View>
        ) : null}
      </ScrollView>

      {!surahPickerOpen && !hadrOpen && activeStation && activeStationIsRunning ? (
        <Animated.View
          style={[
            styles.bottomPlayerShell,
            {
              backgroundColor: bottomPlayerBg,
              borderColor: bottomPlayerBorder,
              height: bottomPlayerCollapsedHeight,
            },
          ]}
        >
          {simpleBottomPlayer || !bottomPlayerExpanded ? (
            <View
              style={[
                styles.bottomPlayerCollapsedRow,
                { paddingBottom: bottomPlayerSafeInset },
              ]}
            >
              {/* Track info */}
              <View style={styles.bpTrackRow}>
                <View style={styles.bpTrackInfoWrap}>
                  <Text style={[styles.bpTrackTitle, { color: bottomPlayerIcon }]} numberOfLines={1}>
                    {bottomPlayerStreamName}
                  </Text>
                  <Text style={[styles.bpTrackMeta, { color: bottomPlayerSubText }]} numberOfLines={1}>
                    {bottomPlayerNowPlayingDetail}
                  </Text>
                </View>
              </View>

              {/* Progress bar */}
              <View style={styles.bpProgressRow}>
                <Text style={[styles.bpTimeText, { color: bottomPlayerSubText }]}>
                  {formatPlaybackClock(controlsSeekDisplaySec)}
                </Text>
                <View style={styles.bpSliderWrap}>
                  {controlsDurationSeekEnabled ? (
                    <Slider
                      style={styles.bpSlider}
                      minimumValue={0}
                      maximumValue={playbackDurationSec}
                      value={controlsSeekDisplaySec}
                      minimumTrackTintColor={bottomPlayerMainActionBg}
                      maximumTrackTintColor="rgba(255,255,255,0.38)"
                      thumbTintColor={bottomPlayerMainActionBg}
                      onSlidingStart={() => { setSeekDraftSec(controlsCurrentSec); }}
                      onValueChange={(value) => { setSeekDraftSec(value); }}
                      onSlidingComplete={(value) => {
                        setSeekDraftSec(value);
                        seekActiveStreamToPosition(value).catch(() => {});
                      }}
                    />
                  ) : controlsTimeshiftSeekEnabled ? (
                    <Slider
                      style={styles.bpSlider}
                      minimumValue={0}
                      maximumValue={MAX_TIMESHIFT_SEC}
                      value={controlsTimeshiftDisplaySec}
                      minimumTrackTintColor={bottomPlayerMainActionBg}
                      maximumTrackTintColor="rgba(255,255,255,0.38)"
                      thumbTintColor={bottomPlayerMainActionBg}
                      onSlidingStart={() => { setTimeshiftDraftSec(timeshiftSec); }}
                      onValueChange={(value) => { setTimeshiftDraftSec(value); }}
                      onSlidingComplete={(value) => {
                        setTimeshiftDraftSec(value);
                        seekActiveStreamToTimeshift(value).catch(() => {});
                      }}
                    />
                  ) : (
                    <View style={styles.bpSliderFallback} />
                  )}
                </View>
                <Text style={[styles.bpTimeText, { color: bottomPlayerSubText }]}>
                  {bottomPlayerRightTimeLabel}
                </Text>
              </View>

              {/* Playback controls */}
              <View style={styles.bpControlsRow}>
                {activeStationIsRunning ? (
                  <TouchableOpacity
                  accessibilityLabel="Stop"
                  accessibilityRole="button"
                    style={styles.bpSecondaryBtn}
                    onPress={() => stopAudio().catch(() => {})}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialIcons name="stop" size={24} color="#ffffff" />
                  </TouchableOpacity>
                ) : (
                  <View style={styles.bpSecondaryBtn} />
                )}

                <TouchableOpacity
                  accessibilityLabel="Back 10 seconds"
                  accessibilityRole="button"
                  style={[styles.bpSecondaryBtn, !controlsCanSeek && styles.bottomPlayerCollapsedStepBtnDisabled]}
                  onPress={() => rewindActiveStreamByTen().catch(() => {})}
                  disabled={!controlsCanSeek}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="replay-10" size={25} color={bottomPlayerIcon} />
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityLabel="Previous"
                  accessibilityRole="button"
                  style={styles.bpSecondaryBtn}
                  onPress={() => playPreviousFromPlayer().catch(() => {})}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="skip-previous" size={28} color={bottomPlayerIcon} />
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityLabel={audioLoading ? 'Cancel' : audioPaused ? 'Play' : 'Pause'}
                  accessibilityRole="button"
                  style={[styles.bottomPlayerCollapsedMainBtn, { backgroundColor: bottomPlayerMainActionBg }]}
                  onPress={() => {
                    if (activeStationIsRunning) {
                      if (audioLoading) {
                        stopAudio().catch(() => {});
                        return;
                      }
                      (audioPaused ? resumeActiveAudio() : pauseActiveAudio()).catch(() => {});
                      return;
                    }

                    if (activeStationIsHadr) {
                      setActiveStationId('hadr');
                      setHadrOpen(true);
                      return;
                    }

                    playStation(activeStation.id as StreamId).catch(() => {});
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons
                    name={audioLoading ? 'hourglass-empty' : activeStationIsRunning ? (audioPaused ? 'play-arrow' : 'pause') : 'play-arrow'}
                    size={30}
                    color={Colors.goldButtonText}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityLabel="Next"
                  accessibilityRole="button"
                  style={styles.bpSecondaryBtn}
                  onPress={() => playNextFromPlayer().catch(() => {})}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="skip-next" size={28} color={bottomPlayerIcon} />
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityLabel="Forward 10 seconds"
                  accessibilityRole="button"
                  style={[styles.bpSecondaryBtn, !controlsCanSeek && styles.bottomPlayerCollapsedStepBtnDisabled]}
                  onPress={() => forwardActiveStreamByTen().catch(() => {})}
                  disabled={!controlsCanSeek}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="forward-10" size={25} color={bottomPlayerIcon} />
                </TouchableOpacity>

                <TouchableOpacity
                  accessibilityLabel="Repeat"
                  accessibilityRole="button"
                  style={[
                    styles.bpSecondaryBtn,
                    repeatEnabled && { backgroundColor: `${bottomPlayerMainActionBg}22`, borderColor: bottomPlayerMainActionBg },
                  ]}
                  onPress={() => setRepeatEnabled((prev) => !prev)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialIcons name="repeat" size={25} color={repeatEnabled ? bottomPlayerMainActionBg : bottomPlayerIcon} />
                </TouchableOpacity>
              </View>

            </View>
          ) : (
            <View style={[styles.bottomPlayerExpandedPanel, { paddingBottom: bottomPlayerSafeInset + 12 }]}>
              <View style={styles.bottomPlayerExpandedHeader} {...bottomPlayerPanResponder.panHandlers}>
                <View style={styles.bottomPlayerExpandedTitleWrap}>
                  <Text style={styles.bottomPlayerExpandedTitle} numberOfLines={1}>
                    {activeStationIsSurahTemplate ? activeSurahName : activeStation.label}
                  </Text>
                  <Text style={styles.bottomPlayerExpandedMeta} numberOfLines={1}>
                    {`${activeStation.label} • ${activeStationMetaText}`}
                  </Text>
                </View>

                <View style={styles.bottomPlayerExpandedHeaderActions}>
                  <TouchableOpacity
                    style={styles.bottomPlayerExpandedHeaderBtn}
                    onPress={() => animateBottomPlayer(false)}
                  >
                    <MaterialIcons name="keyboard-arrow-down" size={22} color="#a9b9b0" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.bottomPlayerExpandedHeaderBtn}
                    onPress={() => {
                      stopAudio().catch(() => {});
                      animateBottomPlayer(false);
                    }}
                  >
                    <MaterialIcons name="close" size={21} color="#a9b9b0" />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.bottomPlayerExpandedSeekBlock}>
                {controlsDurationSeekEnabled ? (
                  <Slider
                    style={styles.bottomPlayerExpandedSeekSlider}
                    minimumValue={0}
                    maximumValue={playbackDurationSec}
                    value={controlsSeekDisplaySec}
                    minimumTrackTintColor={accentColor}
                    maximumTrackTintColor="rgba(255,255,255,0.12)"
                    thumbTintColor={accentColor}
                    onSlidingStart={() => {
                      setSeekDraftSec(controlsCurrentSec);
                    }}
                    onValueChange={(value) => {
                      setSeekDraftSec(value);
                    }}
                    onSlidingComplete={(value) => {
                      setSeekDraftSec(value);
                      seekActiveStreamToPosition(value).catch(() => {});
                    }}
                  />
                ) : controlsTimeshiftSeekEnabled ? (
                  <Slider
                    style={styles.bottomPlayerExpandedSeekSlider}
                    minimumValue={0}
                    maximumValue={MAX_TIMESHIFT_SEC}
                    value={controlsTimeshiftDisplaySec}
                    minimumTrackTintColor={accentColor}
                    maximumTrackTintColor="rgba(255,255,255,0.12)"
                    thumbTintColor={accentColor}
                    onSlidingStart={() => {
                      setTimeshiftDraftSec(timeshiftSec);
                    }}
                    onValueChange={(value) => {
                      setTimeshiftDraftSec(value);
                    }}
                    onSlidingComplete={(value) => {
                      setTimeshiftDraftSec(value);
                      seekActiveStreamToTimeshift(value).catch(() => {});
                    }}
                  />
                ) : (
                  <View style={styles.bottomPlayerExpandedSeekFallback} />
                )}

                <View style={styles.bottomPlayerExpandedTimeRow}>
                  <Text style={styles.bottomPlayerExpandedTimeText}>{formatPlaybackClock(controlsSeekDisplaySec)}</Text>
                  <Text style={styles.bottomPlayerExpandedTimeText}>{bottomPlayerRightTimeLabel}</Text>
                </View>
              </View>

              <View style={styles.bottomPlayerMainControlsRow}>
                <TouchableOpacity
                  style={styles.bottomPlayerCircleAction}
                  onPress={() => playPreviousFromPlayer().catch(() => {})}
                >
                  <MaterialIcons name="skip-previous" size={24} color="#a9b9b0" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.bottomPlayerCircleAction, !controlsCanSeek && styles.bottomPlayerCircleActionDisabled]}
                  onPress={() => rewindActiveStreamByTen().catch(() => {})}
                  disabled={!controlsCanSeek}
                >
                  <MaterialIcons name="replay-10" size={24} color="#a9b9b0" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.bottomPlayerMainPlayBtn, { backgroundColor: accentColor }]}
                  onPress={() => {
                    if (activeStationIsRunning) {
                      if (audioLoading) {
                        stopAudio().catch(() => {});
                        return;
                      }
                      (audioPaused ? resumeActiveAudio() : pauseActiveAudio()).catch(() => {});
                      return;
                    }

                    if (activeStationIsHadr) {
                      setActiveStationId('hadr');
                      setHadrOpen(true);
                      return;
                    }

                    playStation(activeStation.id as StreamId).catch(() => {});
                  }}
                >
                  <MaterialIcons
                    name={audioLoading ? 'hourglass-empty' : activeStationIsRunning ? (audioPaused ? 'play-arrow' : 'pause') : 'play-arrow'}
                    size={36}
                    color="#ffffff"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.bottomPlayerCircleAction, !controlsCanSeek && styles.bottomPlayerCircleActionDisabled]}
                  onPress={() => forwardActiveStreamByTen().catch(() => {})}
                  disabled={!controlsCanSeek}
                >
                  <MaterialIcons name="forward-10" size={24} color="#a9b9b0" />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.bottomPlayerCircleAction}
                  onPress={() => playNextFromPlayer().catch(() => {})}
                >
                  <MaterialIcons name="skip-next" size={24} color="#a9b9b0" />
                </TouchableOpacity>
              </View>

              <View style={styles.bottomPlayerUtilityRow}>
                <TouchableOpacity
                  style={[
                    styles.bottomPlayerUtilityBtn,
                    repeatEnabled && { borderColor: accentColor, backgroundColor: 'rgba(154,211,187,0.14)' },
                  ]}
                  onPress={() => setRepeatEnabled((prev) => !prev)}
                >
                  <MaterialIcons name="repeat" size={18} color={repeatEnabled ? accentColor : '#a9b9b0'} />
                  <Text style={[styles.bottomPlayerUtilityText, repeatEnabled && { color: accentColor }]}>Repeat</Text>
                </TouchableOpacity>

                {controlsCanSeek ? (
                  <TouchableOpacity style={styles.bottomPlayerUtilityBtn} onPress={() => resyncActiveStreamToLive().catch(() => {})}>
                    <MaterialIcons name="sync" size={18} color="#a9b9b0" />
                    <Text style={styles.bottomPlayerUtilityText}>Resync</Text>
                  </TouchableOpacity>
                ) : null}

                {activeStationIsSurahTemplate ? (
                  <TouchableOpacity style={styles.bottomPlayerUtilityBtn} onPress={() => openSurahPickerForStation(activeStation.id)}>
                    <MaterialIcons name="search" size={18} color="#a9b9b0" />
                    <Text style={styles.bottomPlayerUtilityText}>Surah List</Text>
                  </TouchableOpacity>
                ) : null}

                {activeStationIsHadr ? (
                  <TouchableOpacity
                    style={styles.bottomPlayerUtilityBtn}
                    onPress={() => {
                      setActiveStationId('hadr');
                      setHadrOpen(true);
                    }}
                  >
                    <MaterialIcons name="queue-music" size={18} color="#a9b9b0" />
                    <Text style={styles.bottomPlayerUtilityText}>Juz List</Text>
                  </TouchableOpacity>
                ) : null}

                {activeStationIsRunning ? (
                  <TouchableOpacity style={styles.bottomPlayerUtilityBtn} onPress={() => stopAudio().catch(() => {})}>
                    <MaterialIcons name="stop" size={18} color="#a9b9b0" />
                    <Text style={styles.bottomPlayerUtilityText}>Stop</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        </Animated.View>
      ) : null}

      <Modal visible={surahPickerOpen} transparent animationType="slide" onRequestClose={() => setSurahPickerOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setSurahPickerOpen(false)}>
          <View />
        </Pressable>
        <View style={[styles.sheet, { backgroundColor: palette.bg, borderColor: palette.border }]}> 
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, nightMode && { color: palette.text }]} numberOfLines={2}>
              {selectedSurahStation?.label ?? 'Choose Surah'}
            </Text>
            <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button" onPress={() => setSurahPickerOpen(false)} style={styles.sheetClose}>
              <MaterialIcons name="close" size={22} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sheetSub, { color: palette.textSub }]}>Tap a Surah to play it.</Text>

          <View style={[styles.searchWrap, { borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}> 
            <MaterialIcons name="search" size={16} color={palette.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: palette.text }]}
              placeholder="Search by name or number"
              placeholderTextColor={palette.textMuted}
              value={surahSearch}
              onChangeText={setSurahSearch}
              returnKeyType="search"
            />
            {surahSearch.length > 0 ? (
              <TouchableOpacity onPress={() => setSurahSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <MaterialIcons name="close" size={16} color={palette.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.sheetActions}>
            <TouchableOpacity
              style={[styles.sheetActionBtn, { backgroundColor: palette.primary }]}
              onPress={() => {
                if (!selectedSurahStationId) return;
                playSurahTrack(selectedSurahStationId, selectedSurahForStation).catch(() => {});
                setSurahPickerOpen(false);
              }}
              disabled={!selectedSurahStationId}
            >
              <MaterialIcons name="play-arrow" size={16} color="#ffffff" />
              <Text style={styles.sheetActionText}>{`Play ${SURAH_NAMES[selectedSurahForStation] ?? `Surah ${selectedSurahForStation}`}`}</Text>
            </TouchableOpacity>

            {selectedSurahStationId === activeStationId && !audioLoading && (audioPlaying || audioPaused) ? (
              <TouchableOpacity
                style={[styles.sheetActionBtn, { backgroundColor: '#6f776f' }]}
                onPress={() => (audioPaused ? resumeActiveAudio() : pauseActiveAudio()).catch(() => {})}
              >
                <MaterialIcons name={audioPaused ? 'play-arrow' : 'pause'} size={16} color="#ffffff" />
                <Text style={styles.sheetActionText}>{audioPaused ? 'Resume' : 'Pause'}</Text>
              </TouchableOpacity>
            ) : null}

            {selectedSurahStationId === activeStationId && (audioPlaying || audioLoading || audioPaused) ? (
              <TouchableOpacity
                style={[styles.sheetActionBtn, { backgroundColor: '#a33a2c' }]}
                onPress={() => stopAudio().catch(() => {})}
              >
                <MaterialIcons name="stop" size={16} color="#ffffff" />
                <Text style={styles.sheetActionText}>Stop</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <ScrollView showsVerticalScrollIndicator style={styles.surahList} keyboardShouldPersistTaps="handled">
            {filteredSurahs.map((surah) => {
              const isSelected = selectedSurahForStation === surah.num;
              const isCurrent = selectedSurahStationId === activeStationId && playingSurah === surah.num;

              return (
                <TouchableOpacity
                  key={surah.num}
                  style={[
                    styles.surahRow,
                    {
                      borderBottomColor: palette.border,
                      backgroundColor: isSelected ? palette.surfaceAlt : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    if (!selectedSurahStationId) return;
                    setSelectedSurahByStation((prev) => ({ ...prev, [selectedSurahStationId]: surah.num }));
                    playSurahTrack(selectedSurahStationId, surah.num).catch(() => {});
                    setSurahPickerOpen(false);
                  }}
                  activeOpacity={0.82}
                >
                  <View style={[styles.surahNum, { backgroundColor: `${accentColor}24` }]}>
                    <Text style={[styles.surahNumText, { color: accentColor }]}>{surah.num}</Text>
                  </View>
                  <View style={styles.sheetRowTextWrap}>
                    <Text style={[styles.surahName, { color: palette.text }]}>{surah.name}</Text>
                  </View>
                  <MaterialIcons name={isCurrent ? 'graphic-eq' : 'play-circle-outline'} size={20} color={accentColor} />
                </TouchableOpacity>
              );
            })}
            {!filteredSurahs.length ? (
              <View style={styles.emptyRow}>
                <Text style={[styles.emptyText, { color: palette.textMuted }]}>No Surah found</Text>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </Modal>

      <Modal visible={hadrOpen} transparent animationType="slide" onRequestClose={() => setHadrOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setHadrOpen(false)}>
          <View />
        </Pressable>
        <View style={[styles.sheet, { backgroundColor: palette.bg, borderColor: palette.border }]}> 
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, nightMode && { color: palette.text }]}>Full Quran Hadr</Text>
            <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button" onPress={() => setHadrOpen(false)} style={styles.sheetClose}>
              <MaterialIcons name="close" size={22} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.sheetSub, { color: palette.textSub }]}>
            Tap a Juz to play it. The next one plays by itself.
          </Text>

          {downloadAllProgress ? (
            <Text style={[styles.sheetSub, { color: palette.textSub, marginTop: 4 }]}>
              Saving to this phone: {downloadAllProgress.done}/{downloadAllProgress.total}
            </Text>
          ) : null}

          <View style={styles.hadrPrimaryActionRow}>
            <TouchableOpacity
              style={[styles.hadrPrimaryActionBtn, { backgroundColor: palette.primary }]}
              onPress={() => playHadrJuz(selectedHadrJuz, { closeSheet: true }).catch(() => {})}
              activeOpacity={0.85}
            >
              <MaterialIcons name="play-arrow" size={20} color="#ffffff" />
              <Text style={styles.hadrPrimaryActionText}>Play Juz {selectedHadrJuz}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.hadrSecondaryActionGrid}>
            <TouchableOpacity
              style={[styles.hadrSecondaryActionBtn, { backgroundColor: '#1f6852' }]}
              onPress={() => playRandomHadrJuz({ closeSheet: true }).catch(() => {})}
              activeOpacity={0.85}
            >
              <MaterialIcons name="shuffle" size={18} color="#ffffff" />
              <Text style={styles.hadrSecondaryActionText}>Random Juz</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.hadrSecondaryActionBtn,
                { backgroundColor: '#1f6852' },
                downloadingAllHadr && { opacity: 0.7 },
              ]}
              onPress={() => {
                void downloadAllHadrJuz();
              }}
              disabled={downloadingAllHadr}
              activeOpacity={0.85}
            >
              <MaterialIcons name={downloadingAllHadr ? 'hourglass-empty' : 'download'} size={18} color="#ffffff" />
              <Text style={styles.hadrSecondaryActionText}>{downloadingAllHadr ? 'Downloading…' : 'Download all'}</Text>
            </TouchableOpacity>

            {activeStationId === 'hadr' && !audioLoading && (audioPlaying || audioPaused) ? (
              <TouchableOpacity
                style={[styles.hadrSecondaryActionBtn, { backgroundColor: '#6f776f' }]}
                onPress={() => (audioPaused ? resumeActiveAudio() : pauseActiveAudio()).catch(() => {})}
                activeOpacity={0.85}
              >
                <MaterialIcons name={audioPaused ? 'play-arrow' : 'pause'} size={18} color="#ffffff" />
                <Text style={styles.hadrSecondaryActionText}>{audioPaused ? 'Resume' : 'Pause'}</Text>
              </TouchableOpacity>
            ) : null}

            {activeStationId === 'hadr' && (audioPlaying || audioLoading || audioPaused) ? (
              <TouchableOpacity
                style={[styles.hadrSecondaryActionBtn, { backgroundColor: '#a33a2c' }]}
                onPress={() => stopAudio().catch(() => {})}
                activeOpacity={0.85}
              >
                <MaterialIcons name="stop" size={18} color="#ffffff" />
                <Text style={styles.hadrSecondaryActionText}>Stop</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <ScrollView showsVerticalScrollIndicator style={styles.surahList} keyboardShouldPersistTaps="handled">
            {Array.from({ length: 30 }, (_, index) => index + 1).map((juz) => {
              const startSurah = JUZ_START_SURAH[juz] ?? 1;
              const isSelected = selectedHadrJuz === juz;
              const isCurrent = activeStationId === 'hadr' && playingHadrJuz === juz;
              const isAvailable = Boolean(HADR_JUZ_TRACKS[juz]);
              const isCached = !!cachedHadrJuzSet[juz];
              const isDownloading = !!downloadingHadrJuzSet[juz] || downloadingAllHadr;

              return (
                <TouchableOpacity
                  key={juz}
                  style={[
                    styles.surahRow,
                    {
                      borderBottomColor: palette.border,
                      backgroundColor: isSelected ? palette.surfaceAlt : 'transparent',
                      opacity: isAvailable ? 1 : 0.45,
                    },
                  ]}
                  onPress={() => {
                    setSelectedHadrJuz(juz);
                    playHadrJuz(juz, { closeSheet: true }).catch(() => {});
                  }}
                  disabled={!isAvailable}
                  activeOpacity={0.82}
                >
                  <View style={[styles.surahNum, { backgroundColor: `${accentColor}24` }]}>
                    <Text style={[styles.surahNumText, { color: accentColor }]}>{juz}</Text>
                  </View>
                  <View style={styles.sheetRowTextWrap}>
                    <Text style={[styles.surahName, { color: palette.text }]}>Juz {juz}</Text>
                    <Text style={[styles.sheetRowMeta, { color: palette.textSub }]}>
                      {isAvailable
                        ? isCached
                          ? `Saved on this phone, starts at ${SURAH_NAMES[startSurah]}`
                          : `Starts at ${SURAH_NAMES[startSurah]}`
                        : 'Not available yet'}
                    </Text>
                  </View>
                  {isAvailable ? (
                    <TouchableOpacity
                      onPress={(event) => {
                        event.stopPropagation();
                        void downloadSingleHadrJuz(juz);
                      }}
                      disabled={isCached || isDownloading}
                      style={styles.hadrRowActionBtn}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons
                        name={isCached ? 'check-circle' : isDownloading ? 'hourglass-empty' : 'download'}
                        size={18}
                        color={isCached ? '#1f6852' : accentColor}
                      />
                    </TouchableOpacity>
                  ) : null}
                  <MaterialIcons name={isCurrent ? 'graphic-eq' : 'play-circle-outline'} size={20} color={accentColor} />
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

export default function StreamRoute() {
  return <StreamScreen />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: { gap: 18, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28 },
  headerLivePill: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderRadius: Radius.md, backgroundColor: Colors.error },
  headerLiveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffffff' },
  headerLiveText: { width: 62, fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 14, lineHeight: 19 },
  railTitle: { paddingHorizontal: 16 },
  sectionTitle: { ...Typography.titleLarge, color: Colors.forest },
  stationStack: { gap: 26 },
  stationGroupCard: { gap: 12, marginHorizontal: -16 },
  qariRailContent: { gap: 12, paddingHorizontal: 16 },
  otherStreamsWrap: { gap: 12 },
  otherStreamsStack: {
    gap: 12,
  },
  stationCard: { borderWidth: 1, borderRadius: Radius.lg, overflow: 'hidden' },
  stationCardActive: { borderWidth: 1.5 },
  stationCardCompact: {
  },
  stationMediaWrapLogo: { height: 132, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
  stationLogo: { width: 216, height: 108 },
  sheetClose: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -12 },
  stationMediaWrap: { height: 150, position: 'relative', backgroundColor: Colors.band },
  stationMediaWrapCompact: { height: 196 },
  stationMedia: {
    width: '100%',
    height: '100%',
  },
  livePulseDot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    right: 10,
    top: 10,
    backgroundColor: '#dd9288',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  stationBody: { gap: 8, padding: 16 },
  stationBodyCompact: {
    padding: 12,
    gap: 8,
  },
  stationName: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 26 },
  stationStatus: { flex: 1, fontSize: 15.5, lineHeight: 22 },
  stationStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  eqWrap: {
    width: 12,
    height: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  eqBar: {
    width: 2.5,
    height: 13,
    borderRadius: 2,
  },
  stationActions: { gap: 10, marginTop: 4 },
  secondaryControlRow: { flexDirection: 'row', gap: 10 },
  bottomPlayerShell: {
    borderTopWidth: 1,
    overflow: 'hidden',
    zIndex: 24,
  },
  bottomPlayerCollapsedRow: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 4,
  },
  bottomPlayerCollapsedStepBtnDisabled: {
    opacity: 0.34,
  },
  bottomPlayerCollapsedMainBtn: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' },
  bpTrackRow: { paddingHorizontal: 16 },
  bpTrackInfoWrap: { gap: 1 },
  bpTrackTitle: { fontFamily: Fonts.semibold, fontSize: 16.5, lineHeight: 23 },
  bpTrackMeta: { fontSize: 14.5, lineHeight: 20 },
  bpProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    gap: 4,
  },
  bpSliderWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  bpSlider: {
    height: 40,
  },
  bpSliderFallback: { height: 4, borderRadius: 2, marginVertical: 18, backgroundColor: 'rgba(255,255,255,0.3)' },
  bpTimeText: { minWidth: 48, fontSize: 13.5, lineHeight: 19, textAlign: 'center', fontVariant: ['tabular-nums'] },
  bpControlsRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 6 },
  bpSecondaryBtn: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: 'transparent' },
  bottomPlayerExpandedPanel: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 12,
  },
  bottomPlayerExpandedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomPlayerExpandedTitleWrap: {
    flex: 1,
    gap: 3,
  },
  bottomPlayerExpandedTitle: {
    color: '#f5f3ec',
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 34,
  },
  bottomPlayerExpandedMeta: {
    color: '#a9b9b0',
    fontSize: 14.5,
    fontWeight: '600',
  },
  bottomPlayerExpandedHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bottomPlayerExpandedHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  bottomPlayerExpandedSeekBlock: {
    gap: 6,
  },
  bottomPlayerExpandedSeekSlider: {
    height: 34,
    marginHorizontal: -6,
  },
  bottomPlayerExpandedSeekFallback: {
    height: 6,
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  bottomPlayerExpandedTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomPlayerExpandedTimeText: {
    color: '#8a9c92',
    fontSize: 13.5,
    fontWeight: '600',
  },
  bottomPlayerMainControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radius.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  bottomPlayerCircleAction: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  bottomPlayerCircleActionDisabled: {
    opacity: 0.35,
  },
  bottomPlayerMainPlayBtn: {
    width: 86,
    height: 86,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomPlayerUtilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  bottomPlayerUtilityBtn: {
    minHeight: 44,
    justifyContent: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: Radius.md,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  bottomPlayerUtilityText: {
    color: '#a9b9b0',
    fontSize: 13.5,
    fontWeight: '600',
  },
  autoNextText: { fontSize: 14.5, lineHeight: 20 },
  primaryControl: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 14, borderRadius: Radius.md },
  primaryControlText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 16, lineHeight: 22 },
  secondaryControlWide: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: Radius.md, borderWidth: 1 },
  secondaryControlHalf: {
    flex: 1,
  },
  secondaryControlWideText: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 20 },
  notifyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, paddingTop: 14, borderTopWidth: 1 },
  notifyLabel: { flex: 1, fontSize: 15.5, lineHeight: 22 },
  notifyHint: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  infoCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  infoText: { flex: 1, fontSize: 15, lineHeight: 21 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  sheet: { maxHeight: '82%', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 24, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: { flex: 1, ...Typography.titleLarge, color: Colors.forest },
  sheetSub: { fontSize: 15, lineHeight: 21, marginBottom: 10 },
  searchWrap: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: Radius.md, borderWidth: 1 },
  searchInput: { flex: 1, height: 48, fontSize: 16 },
  sheetActions: {
    marginTop: 10,
    flexDirection: 'row',
    gap: 8,
  },
  sheetActionBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 10, borderRadius: Radius.md },
  sheetActionText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 15.5, lineHeight: 21 },
  hadrPrimaryActionRow: {
    marginTop: 10,
  },
  hadrPrimaryActionBtn: {
    borderRadius: Radius.md,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  hadrPrimaryActionText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 16, lineHeight: 22 },
  hadrSecondaryActionGrid: {
    marginTop: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  hadrSecondaryActionBtn: {
    borderRadius: Radius.md,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexBasis: '48%',
    flexGrow: 1,
  },
  hadrSecondaryActionText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 15, lineHeight: 20 },
  surahList: {
    marginTop: 10,
    maxHeight: 330,
  },
  surahRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 6, paddingVertical: 8, borderBottomWidth: 1 },
  surahNum: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surahNumText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  surahName: { fontFamily: Fonts.medium, fontSize: 16.5, lineHeight: 23 },
  sheetRowTextWrap: {
    flex: 1,
    gap: 2,
  },
  sheetRowMeta: { fontSize: 14, lineHeight: 19 },
  hadrRowActionBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  emptyRow: {
    paddingVertical: 22,
    alignItems: 'center',
  },
  emptyText: { fontSize: 16, lineHeight: 23 },
});
