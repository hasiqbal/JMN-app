import React, { useState, useRef, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  View,
  ScrollView,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import Reanimated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Colors, Fonts, Night, Radius, Spacing, Typography } from '@/constants/theme';
import type { HowToGuide, HowToSection, HowToStep, HowToStepImage } from '@/howtoguides/types';
import { useNightMode } from '@/hooks/useNightMode';
import { fetchHowToGuides } from '@/services/contentService';
import {
  GuideStepCard,
  GuideSectionHeading,
  InlineArabicText,
  ARABIC_SEGMENT_MATCH_REGEX,
  hasArabic,
  transliterationFromText,
} from '@/components/howto';

type ParentTileVisualKey = 'purification' | 'salah' | 'fasting' | 'zakaat' | 'hajj';

const PARENT_TILE_BACKGROUND_BY_KEY: Record<ParentTileVisualKey, any> = {
  purification: require('@/assets/images/background/wudhu.jpg'),
  salah: require('@/assets/images/background/salah.jpg'),
  fasting: require('@/assets/images/background/kiswahkaabah.jpg'),
  zakaat: require('@/assets/images/background/zakaat.jpg'),
  hajj: require('@/assets/images/reciters/sky/arafat.jpeg'),
};

const DEFAULT_PARENT_TILE_BACKGROUND = require('@/assets/images/background/salah.jpg');

const PARENT_TILE_ICON_BY_KEY: Record<ParentTileVisualKey, keyof typeof MaterialIcons.glyphMap> = {
  purification: 'water-drop',
  salah: 'self-improvement',
  fasting: 'nights-stay',
  zakaat: 'volunteer-activism',
  hajj: 'travel-explore',
};

function resolveParentTileVisualKey(groupName: string): ParentTileVisualKey | null {
  const label = groupName.trim();
  const normalized = label.toLowerCase();

  if (
    /purification|wudhu|wudu/.test(normalized)
  ) {
    return 'purification';
  }

  if (
    /salah|salat|namaz/.test(normalized)
  ) {
    return 'salah';
  }

  if (
    /fasting|roza|sawm/.test(normalized)
  ) {
    return 'fasting';
  }

  if (
    /zakaat|zakat/.test(normalized)
  ) {
    return 'zakaat';
  }

  if (
    /hajj|umrah/.test(normalized)
  ) {
    return 'hajj';
  }

  return null;
}

function getParentTileBackground(groupName: string) {
  const visualKey = resolveParentTileVisualKey(groupName);
  return visualKey ? PARENT_TILE_BACKGROUND_BY_KEY[visualKey] : DEFAULT_PARENT_TILE_BACKGROUND;
}

function getParentTileIcon(groupName: string): keyof typeof MaterialIcons.glyphMap {
  const visualKey = resolveParentTileVisualKey(groupName);
  return visualKey ? PARENT_TILE_ICON_BY_KEY[visualKey] : 'menu-book';
}

// Night palette used by the screen shell (parent tiles, guide cards, image viewer).
// Content-level components import their own palette via `pickPalette(nightMode)`.
const NIGHT = {
  bg: Night.bg,
  surface: Night.surface,
  surfaceAlt: Night.surfaceAlt,
  border: Night.borderStrong,
  text: Night.text,
  textSub: Night.textSub,
  textMuted: Night.textMuted,
  accent: Night.accent,
  primary: Night.accent,
};

const MATERIAL_ICON_NAME_REGEX = /^[a-z0-9_-]+$/i;

// ── Main Screen ───────────────────────────────────────────────────────────
export default function HowToScreen() {
  const insets = useSafeAreaInsets();
  const { nightMode } = useNightMode();
  const N = nightMode ? NIGHT : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }, N && { backgroundColor: N.bg }]}>
      {/* Content */}
      <HowToContent nightMode={nightMode} />
    </View>
  );
}

// ── How To Content ────────────────────────────────────────────────────────
function HowToContent({ nightMode }: { nightMode: boolean }) {
  const N = nightMode ? NIGHT : null;
  const { width: viewportWidth } = useWindowDimensions();
  const params = useLocalSearchParams<{ entry?: string }>();
  const [selectedParentGroup, setSelectedParentGroup] = useState<string | null>(null);
  const [expandedGuide, setExpandedGuide] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [remoteGuides, setRemoteGuides] = useState<HowToGuide[]>([]);
  const [activeImage, setActiveImage] = useState<{ uri: string; caption: string; source?: string } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const sectionYRefs = useRef<Record<string, number>>({});
  const guideYRefs = useRef<Record<string, number>>({});
  const imageZoomScale = useSharedValue(1);
  const imageSavedZoomScale = useSharedValue(1);
  const imageTranslateX = useSharedValue(0);
  const imageTranslateY = useSharedValue(0);
  const imageSavedTranslateX = useSharedValue(0);
  const imageSavedTranslateY = useSharedValue(0);
  const fromHomeQuickAction = params.entry === 'home';
  const homeQuickActionHandledRef = useRef(false);

  React.useEffect(() => {
    if (!fromHomeQuickAction) {
      homeQuickActionHandledRef.current = false;
      return;
    }
    if (homeQuickActionHandledRef.current) return;

    homeQuickActionHandledRef.current = true;
    setSelectedParentGroup(null);
    setExpandedGuide(null);
    setExpandedSection(null);
  }, [fromHomeQuickAction]);

  const imageViewerVisible = activeImage !== null;
  const viewerBaseWidth = Math.max(260, viewportWidth - 28);
  const viewerBaseHeight = viewerBaseWidth * 0.62;

  const resetImageTransform = useCallback(() => {
    imageZoomScale.value = 1;
    imageSavedZoomScale.value = 1;
    imageTranslateX.value = 0;
    imageTranslateY.value = 0;
    imageSavedTranslateX.value = 0;
    imageSavedTranslateY.value = 0;
  }, [
    imageSavedTranslateX,
    imageSavedTranslateY,
    imageSavedZoomScale,
    imageTranslateX,
    imageTranslateY,
    imageZoomScale,
  ]);

  const applyViewerScale = useCallback((targetScale: number) => {
    const boundedScale = Math.max(1, Math.min(targetScale, 4));
    imageZoomScale.value = withSpring(boundedScale, { damping: 20, stiffness: 260 });
    imageSavedZoomScale.value = boundedScale;

    if (boundedScale <= 1.01) {
      imageTranslateX.value = withSpring(0, { damping: 20, stiffness: 260 });
      imageTranslateY.value = withSpring(0, { damping: 20, stiffness: 260 });
      imageSavedTranslateX.value = 0;
      imageSavedTranslateY.value = 0;
      return;
    }

    const maxOffsetX = Math.max(0, ((viewerBaseWidth * boundedScale) - viewerBaseWidth) / 2);
    const maxOffsetY = Math.max(0, ((viewerBaseHeight * boundedScale) - viewerBaseHeight) / 2);
    const clampedX = Math.max(-maxOffsetX, Math.min(maxOffsetX, imageTranslateX.value));
    const clampedY = Math.max(-maxOffsetY, Math.min(maxOffsetY, imageTranslateY.value));

    imageTranslateX.value = withSpring(clampedX, { damping: 20, stiffness: 260 });
    imageTranslateY.value = withSpring(clampedY, { damping: 20, stiffness: 260 });
    imageSavedTranslateX.value = clampedX;
    imageSavedTranslateY.value = clampedY;
  }, [
    imageSavedTranslateX,
    imageSavedTranslateY,
    imageSavedZoomScale,
    imageTranslateX,
    imageTranslateY,
    imageZoomScale,
    viewerBaseHeight,
    viewerBaseWidth,
  ]);

  const zoomInImage = useCallback(() => {
    applyViewerScale(imageSavedZoomScale.value + 0.35);
  }, [applyViewerScale, imageSavedZoomScale]);

  const zoomOutImage = useCallback(() => {
    applyViewerScale(imageSavedZoomScale.value - 0.35);
  }, [applyViewerScale, imageSavedZoomScale]);

  const openImageViewer = useCallback((photo: { uri: string; caption: string; source?: string }) => {
    setActiveImage(photo);
    resetImageTransform();
  }, [resetImageTransform]);

  const closeImageViewer = useCallback(() => {
    setActiveImage(null);
    resetImageTransform();
  }, [resetImageTransform]);

  const imageGestures = useMemo(
    () => Gesture.Simultaneous(
      Gesture.Pinch()
        .onUpdate((e) => {
          const nextScale = Math.max(1, Math.min(imageSavedZoomScale.value * e.scale, 4));
          imageZoomScale.value = nextScale;

          const maxOffsetX = Math.max(0, ((viewerBaseWidth * nextScale) - viewerBaseWidth) / 2);
          const maxOffsetY = Math.max(0, ((viewerBaseHeight * nextScale) - viewerBaseHeight) / 2);
          imageTranslateX.value = Math.max(-maxOffsetX, Math.min(maxOffsetX, imageTranslateX.value));
          imageTranslateY.value = Math.max(-maxOffsetY, Math.min(maxOffsetY, imageTranslateY.value));
        })
        .onEnd(() => {
          if (imageZoomScale.value < 1.03) {
            imageZoomScale.value = withSpring(1, { damping: 20, stiffness: 260 });
            imageSavedZoomScale.value = 1;
            imageTranslateX.value = withSpring(0, { damping: 20, stiffness: 260 });
            imageTranslateY.value = withSpring(0, { damping: 20, stiffness: 260 });
            imageSavedTranslateX.value = 0;
            imageSavedTranslateY.value = 0;
            return;
          }

          imageSavedZoomScale.value = imageZoomScale.value;
          const maxOffsetX = Math.max(0, ((viewerBaseWidth * imageZoomScale.value) - viewerBaseWidth) / 2);
          const maxOffsetY = Math.max(0, ((viewerBaseHeight * imageZoomScale.value) - viewerBaseHeight) / 2);
          imageTranslateX.value = Math.max(-maxOffsetX, Math.min(maxOffsetX, imageTranslateX.value));
          imageTranslateY.value = Math.max(-maxOffsetY, Math.min(maxOffsetY, imageTranslateY.value));
          imageSavedTranslateX.value = imageTranslateX.value;
          imageSavedTranslateY.value = imageTranslateY.value;
        }),
      Gesture.Pan()
        .onUpdate((e) => {
          if (imageZoomScale.value <= 1.01) return;

          const maxOffsetX = Math.max(0, ((viewerBaseWidth * imageZoomScale.value) - viewerBaseWidth) / 2);
          const maxOffsetY = Math.max(0, ((viewerBaseHeight * imageZoomScale.value) - viewerBaseHeight) / 2);
          const nextX = imageSavedTranslateX.value + e.translationX;
          const nextY = imageSavedTranslateY.value + e.translationY;

          imageTranslateX.value = Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX));
          imageTranslateY.value = Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY));
        })
        .onEnd(() => {
          imageSavedTranslateX.value = imageTranslateX.value;
          imageSavedTranslateY.value = imageTranslateY.value;
        }),
      Gesture.Tap()
        .numberOfTaps(2)
        .onEnd(() => {
          imageZoomScale.value = withSpring(1, { damping: 20, stiffness: 260 });
          imageSavedZoomScale.value = 1;
          imageTranslateX.value = withSpring(0, { damping: 20, stiffness: 260 });
          imageTranslateY.value = withSpring(0, { damping: 20, stiffness: 260 });
          imageSavedTranslateX.value = 0;
          imageSavedTranslateY.value = 0;
        })
    ),
    [
      imageSavedTranslateX,
      imageSavedTranslateY,
      imageSavedZoomScale,
      imageTranslateX,
      imageTranslateY,
      imageZoomScale,
      viewerBaseHeight,
      viewerBaseWidth,
    ]
  );

  const imageTransformStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: imageTranslateX.value },
      { translateY: imageTranslateY.value },
      { scale: imageZoomScale.value },
    ],
  }));

  const loadRemoteGuides = useCallback(async (asRefresh = false) => {
    if (asRefresh) {
      setRefreshing(true);
    } else {
      setLoadingRemote(true);
    }

    try {
      if (asRefresh) {
        const rows = await fetchHowToGuides({ forceRefresh: true });
        setRemoteGuides(rows);
      } else {
        // Render quickly from cache, then revalidate from network so portal edits appear without manual refresh.
        const cachedRows = await fetchHowToGuides({ forceRefresh: false });
        setRemoteGuides(cachedRows);

        const liveRows = await fetchHowToGuides({ forceRefresh: true });
        // Preserve cached content if live refresh temporarily returns nothing.
        if (liveRows.length > 0 || cachedRows.length === 0) {
          setRemoteGuides(liveRows);
        }
      }
      setRemoteError(null);
    } catch {
      setRemoteError('Could not load how-to guides right now.');
    } finally {
      setRefreshing(false);
      setLoadingRemote(false);
    }
  }, []);

  const onPullRefresh = useCallback(async () => {
    await loadRemoteGuides(true);
  }, [loadRemoteGuides]);

  React.useEffect(() => {
    void loadRemoteGuides(false);
  }, [loadRemoteGuides]);

  const handleSectionToggle = (secKey: string) => {
    const opening = expandedSection !== secKey;
    setExpandedSection(opening ? secKey : null);
    if (opening) {
      setTimeout(() => {
        const y = sectionYRefs.current[secKey];
        if (y !== undefined) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
        }
      }, 80);
    }
  };

  const handleGuideToggle = (guideId: string, isOpen: boolean) => {
    setExpandedGuide(isOpen ? null : guideId);
    setExpandedSection(null);
    if (!isOpen) {
      setTimeout(() => {
        const y = guideYRefs.current[guideId];
        if (y !== undefined) {
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
        }
      }, 80);
    }
  };

  const activeGuides = useMemo(
    () => {
      if (remoteGuides.length > 0) return remoteGuides;
      return [];
    },
    [remoteGuides]
  );

  const guideCards = useMemo(
    () => activeGuides.filter((guide, index, arr) => arr.findIndex(g => g.title === guide.title) === index),
    [activeGuides]
  );

  const groupedGuideCards = useMemo(() => {
    const groups = new Map<string, typeof guideCards>();
    guideCards.forEach((guide) => {
      const key = guide.parentGroup ?? 'General';
      const existing = groups.get(key) ?? [];
      existing.push(guide);
      groups.set(key, existing);
    });

    const groupOrder: Record<string, number> = {
      Purification: 1,
      طہارت: 1,
      Salah: 2,
      نماز: 2,
      Fasting: 3,
      روزہ: 3,
      Zakaat: 4,
      زکوٰۃ: 4,
      'Hajj & Umrah': 5,
      'حج و عمرہ': 5,
      General: 999,
      عمومی: 999,
    };

    const orderedNames = Array.from(groups.keys()).sort((a, b) => {
      const rankA = groupOrder[a] ?? 100;
      const rankB = groupOrder[b] ?? 100;

      if (rankA !== rankB) {
        return rankA - rankB;
      }

      return a.localeCompare(b);
    });

    return orderedNames.map((name) => ({
      name,
      guides: groups.get(name) ?? [],
    }));
  }, [guideCards]);

  const parentGroupTiles = useMemo(
    () => groupedGuideCards.filter((group) => group.name !== 'General' && group.name !== 'عمومی'),
    [groupedGuideCards]
  );

  const generalGuides = useMemo(
    () => groupedGuideCards.find((group) => group.name === 'General' || group.name === 'عمومی')?.guides ?? [],
    [groupedGuideCards]
  );

  const selectedGroupGuides = useMemo(
    () => groupedGuideCards.find((group) => group.name === selectedParentGroup)?.guides ?? [],
    [groupedGuideCards, selectedParentGroup]
  );

  const splitBilingualTitle = (title: string) => {
    // Strip pronunciation helpers in parentheses like "(Witr)" — redundant when we show English + Arabic separately.
    const withoutParens = title.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const matches = withoutParens.match(ARABIC_SEGMENT_MATCH_REGEX);
    if (!matches || matches.length === 0) return { english: withoutParens, arabic: null as string | null };
    const arabic = matches.join(' ').replace(/\s+/g, ' ').trim();
    const english = withoutParens.replace(ARABIC_SEGMENT_MATCH_REGEX, ' ').replace(/\s+/g, ' ').trim();
    return { english, arabic };
  };

  const renderGuideCard = (guide: HowToGuide) => {
    const isOpen = expandedGuide === guide.id;
    const isSalahPilot = true;
    const { english } = splitBilingualTitle(guide.title);
    const tint = N ? N.accent : Colors.primary;
    const totalSteps = guide.sections.reduce((count, section) => count + section.steps.length, 0);
    const totalImages = guide.sections.reduce(
      (count, section) => count + section.steps.reduce((stepCount, step) => stepCount + (step.images?.length ?? 0), 0),
      0,
    );
    const recitationBlocks = guide.sections.reduce(
      (count, section) => count + section.steps.reduce(
        (stepCount, step) => stepCount + ((step.blocks ?? []).filter((block) => block.kind === 'recitation').length),
        0,
      ),
      0,
    );

    return (
      <View
        key={guide.id}
        style={[
          howToStyles.guideCard,
          isSalahPilot && howToStyles.salahPilotGuideCard,
          N && { backgroundColor: N.surface, borderColor: N.border },
        ]}
        onLayout={(e) => { guideYRefs.current[guide.id] = e.nativeEvent.layout.y; }}
      >
        <TouchableOpacity
          style={howToStyles.guideHeader}
          onPress={() => handleGuideToggle(guide.id, isOpen)}
          activeOpacity={0.85}
        >
          <View style={[howToStyles.guideIcon, { backgroundColor: tint + '18' }]}>
            {MATERIAL_ICON_NAME_REGEX.test(guide.icon) ? (
              <MaterialIcons name={guide.icon as any} size={20} color={tint} />
            ) : (
              <Text style={[howToStyles.guideIconSymbol, { color: tint }]}>{guide.icon}</Text>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            {english ? <Text style={[howToStyles.guideTitle, N && { color: N.text }]}>{english}</Text> : null}
            <Text style={[howToStyles.guideSub, N && { color: N.textSub }]}>{guide.subtitle}</Text>
          </View>
          <MaterialIcons name={isOpen ? 'expand-less' : 'chevron-right'} size={20} color={N ? N.textMuted : Colors.textSubtle} />
        </TouchableOpacity>

        {isOpen ? (
          <View style={howToStyles.guideBody}>
            {isSalahPilot ? (
              <View style={[
                howToStyles.salahPilotHero,
                N
                  ? { backgroundColor: N.surfaceAlt, borderColor: N.border }
                  : { backgroundColor: Colors.goldSoft, borderColor: 'transparent' },
              ]}>
                <Text style={[howToStyles.salahPilotMeta, N && { color: N.textSub }]}> 
                  {`${guide.sections.length} sections · ${totalSteps} steps · ${recitationBlocks} recitations${totalImages > 0 ? ` · ${totalImages} ${totalImages === 1 ? 'picture' : 'pictures'}` : ''}`}
                </Text>
                {guide.intro ? (
                  <View style={[
                    howToStyles.salahPilotIntroBand,
                    N
                      ? { backgroundColor: 'transparent' }
                      : { backgroundColor: 'transparent' },
                  ]}>
                    <Text style={[howToStyles.introText, N && { color: N.textSub }]}>{guide.intro}</Text>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={[howToStyles.introBand, { borderLeftColor: tint }, N && { backgroundColor: tint + '15' }]}>
                <Text style={[howToStyles.introText, N && { color: N.textSub }]}>{guide.intro}</Text>
              </View>
            )}

            {guide.sections.map((section: HowToSection, si: number) => {
              const secKey = guide.id + '-' + si;
              const secOpen = expandedSection === secKey;
              return (
                <View
                  key={secKey}
                  style={[howToStyles.sectionBlock, isSalahPilot && howToStyles.sectionBlockPilot, N && { backgroundColor: N.surface, borderColor: N.border }]}
                  onLayout={(e) => {
                    const guideY = guideYRefs.current[guide.id] ?? 0;
                    sectionYRefs.current[secKey] = guideY + e.nativeEvent.layout.y;
                  }}
                >
                  <GuideSectionHeading
                    heading={section.heading}
                    accentColor={tint}
                    expanded={secOpen}
                    onToggle={() => handleSectionToggle(secKey)}
                    nightMode={nightMode}
                  />

                  {!secOpen && isSalahPilot ? (
                    <View style={[
                      howToStyles.salahPilotSectionPreview,
                      N
                        ? { backgroundColor: N.surface }
                        : { backgroundColor: 'transparent', borderTopColor: Colors.border },
                    ]}>
                      <Text style={[howToStyles.salahPilotSectionMeta, N && { color: N.textMuted }]}>
                        {`${section.steps.length} ${section.steps.length === 1 ? 'step' : 'steps'} in this section`}
                      </Text>
                      {section.steps.slice(0, 2).map((step, index) => (
                        <View key={`${secKey}-preview-${index}`} style={howToStyles.salahPilotPreviewRow}>
                          <Text style={[howToStyles.salahPilotPreviewBullet, { color: tint }]}>•</Text>
                          <Text numberOfLines={1} style={[howToStyles.salahPilotPreviewText, N && { color: N.textSub }]}>
                            {step.title}
                          </Text>
                        </View>
                      ))}
                    </View>
                  ) : null}

                  {secOpen ? (
                    <View style={[howToStyles.stepsContainer, N && { backgroundColor: N.surface }]}>
                      {section.steps.map((step: HowToStep, stepIdx: number) => {
                        const isLastStep = stepIdx === section.steps.length - 1;
                        return (
                          <GuideStepCard
                            key={step.step}
                            step={step.step}
                            title={step.title}
                            blocks={step.blocks}
                            detail={step.detail}
                            note={step.note}
                            accentColor={tint}
                            isLast={isLastStep}
                            nightMode={nightMode}
                            learningMode={isSalahPilot ? 'salah-pilot' : 'default'}
                          >
                            {step.images && step.images.length > 0 ? (
                              <View style={howToStyles.stepMediaList}>
                                {step.images.map((photo: HowToStepImage, photoIdx: number) => (
                                  <TouchableOpacity
                                    key={`${step.step}-media-${photoIdx}`}
                                    style={[
                                      howToStyles.stepMediaCard,
                                      isSalahPilot && howToStyles.stepMediaCardPilot,
                                      isSalahPilot && !N && { backgroundColor: '#ffffff', borderColor: Colors.border },
                                      N && { backgroundColor: N.surfaceAlt, borderColor: N.border },
                                    ]}
                                    onPress={() => openImageViewer(photo)}
                                    activeOpacity={0.9}
                                  >
                                    <View style={howToStyles.stepMediaImageWrap}>
                                      <Image
                                        source={{ uri: photo.uri }}
                                        style={howToStyles.stepMediaImage}
                                        contentFit="cover"
                                        transition={120}
                                      />
                                      <View style={howToStyles.stepMediaExpandBadge}>
                                        <MaterialIcons name="zoom-in" size={14} color="#ffffff" />
                                      </View>
                                    </View>
                                    <View style={howToStyles.stepMediaMeta}>
                                      <Text style={[howToStyles.stepMediaCaption, N && { color: N.textSub }]}>{photo.caption}</Text>
                                      <Text style={[howToStyles.stepMediaHint, N && { color: N.textMuted }]}>
                                        Tap to enlarge
                                      </Text>
                                    </View>
                                  </TouchableOpacity>
                                ))}
                              </View>
                            ) : null}
                          </GuideStepCard>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {guide.notes && guide.notes.length > 0 ? (
              <View style={[
                howToStyles.notesBlock,
                isSalahPilot && howToStyles.notesBlockPilot,
                isSalahPilot && !N && { backgroundColor: Colors.goldSoft, borderColor: 'transparent' },
                N && { backgroundColor: N.surfaceAlt, borderColor: N.border },
              ]}>
                <View style={howToStyles.notesHeader}>
                  <MaterialIcons name="info-outline" size={14} color={N ? N.textMuted : Colors.textSubtle} />
                  <Text style={[howToStyles.notesTitle, N && { color: N.textSub }]}>{isSalahPilot ? 'Study notes' : 'Important notes'}</Text>
                </View>
                {guide.notes.map((note: string, ni: number) => (
                  <View key={ni} style={howToStyles.noteItem}>
                    <View style={[howToStyles.noteDot, { backgroundColor: tint }]} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <InlineArabicText
                        text={note}
                        nightMode={nightMode}
                        style={[howToStyles.noteItemText, N && { color: N.textSub }]}
                      />
                      {hasArabic(note) ? (
                        <Text style={[howToStyles.noteTransliterationText, N && { color: N.textMuted }]}>
                          {transliterationFromText(note)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const renderImageViewerModal = () => (
    <Modal
      visible={imageViewerVisible}
      transparent
      animationType="fade"
      onRequestClose={closeImageViewer}
    >
      <GestureHandlerRootView style={howToStyles.viewerRoot}>
      <View style={howToStyles.viewerBackdrop}>
        <View style={[howToStyles.viewerHeader, N && { borderBottomColor: N.border }]}> 
          <View style={{ flex: 1 }}>
            <Text numberOfLines={2} style={[howToStyles.viewerTitle, N && { color: N.text }]}> 
              {activeImage?.caption ?? 'Image Preview'}
            </Text>
            {activeImage?.source ? (
              <Text numberOfLines={1} style={[howToStyles.viewerSource, N && { color: N.textMuted }]}> 
                {activeImage.source}
              </Text>
            ) : null}
          </View>
          <TouchableOpacity style={howToStyles.viewerCloseBtn} onPress={closeImageViewer} activeOpacity={0.8}>
            <MaterialIcons name="close" size={22} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={howToStyles.viewerBody}>
          <GestureDetector gesture={imageGestures}>
            <View style={howToStyles.viewerGestureArea}>
              <Reanimated.View
                style={[
                  howToStyles.viewerImageFrame,
                  {
                    width: viewerBaseWidth,
                    height: viewerBaseHeight,
                  },
                  imageTransformStyle,
                ]}
              >
                {activeImage ? (
                  <Image
                    source={{ uri: activeImage.uri }}
                    style={StyleSheet.absoluteFillObject}
                    contentFit="contain"
                    transition={120}
                  />
                ) : null}
              </Reanimated.View>
            </View>
          </GestureDetector>
        </View>

        <Text style={howToStyles.viewerHint}>Pinch to zoom, drag to pan, and double-tap to reset.</Text>
        <View style={howToStyles.viewerControls}>
          <TouchableOpacity style={howToStyles.viewerControlBtn} onPress={zoomOutImage} activeOpacity={0.8}>
            <MaterialIcons name="remove" size={22} color="#f5f3ec" />
          </TouchableOpacity>
          <TouchableOpacity style={[howToStyles.viewerControlBtn, howToStyles.viewerControlBtnPrimary]} onPress={resetImageTransform} activeOpacity={0.8}>
            <MaterialIcons name="center-focus-weak" size={18} color="#ffffff" />
          </TouchableOpacity>
          <TouchableOpacity style={howToStyles.viewerControlBtn} onPress={zoomInImage} activeOpacity={0.8}>
            <MaterialIcons name="add" size={22} color="#f5f3ec" />
          </TouchableOpacity>
        </View>
      </View>
      </GestureHandlerRootView>
    </Modal>
  );

  const leaveGroup = useCallback(() => {
    setSelectedParentGroup(null);
    setExpandedGuide(null);
    setExpandedSection(null);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, []);

  // Android's back button leaves the group first, then the screen.
  useFocusEffect(useCallback(() => {
    if (!selectedParentGroup) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { leaveGroup(); return true; });
    return () => back.remove();
  }, [leaveGroup, selectedParentGroup]));

  return (
    <>
      <ScreenHeader night={nightMode} onBack={selectedParentGroup ? leaveGroup : undefined} title={selectedParentGroup ?? 'How-to guides'} />
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[howToStyles.container, N && { backgroundColor: N.bg }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullRefresh}
            tintColor={N ? N.primary : Colors.primary}
          />
        }
      >
        {loadingRemote && guideCards.length === 0 ? (
          <View style={howToStyles.message}>
            <ActivityIndicator color={N ? N.accent : Colors.primary} />
            <Text style={[howToStyles.emptyGroupText, N && { color: N.textSub }]}>Loading the guides…</Text>
          </View>
        ) : null}

        {remoteError ? (
          <View style={[howToStyles.emptyGroupCard, N && { backgroundColor: N.surface, borderColor: N.border }]}> 
            <Text style={[howToStyles.emptyGroupText, N && { color: N.textSub }]}>The guides could not be loaded. Check your internet, then pull down to try again.</Text>
          </View>
        ) : null}

        {selectedParentGroup ? (
          selectedGroupGuides.length > 0 ? (
            (() => {
              const startHere = selectedGroupGuides.slice(0, 2);
              const continueLearning = selectedGroupGuides.slice(2);
              return (
                <>
                  {startHere.length > 0 ? (
                    <>
                      <Text style={[howToStyles.sectionLabel, N && { color: N.text }]}>Start here</Text>
                      {startHere.map(renderGuideCard)}
                    </>
                  ) : null}
                  {continueLearning.length > 0 ? (
                    <>
                      <Text style={[howToStyles.sectionLabel, N && { color: N.text }]}>Continue learning</Text>
                      {continueLearning.map(renderGuideCard)}
                    </>
                  ) : null}
                </>
              );
            })()
          ) : (
            <View style={[howToStyles.emptyGroupCard, N && { backgroundColor: N.surface, borderColor: N.border }]}>
              <Text style={[howToStyles.emptyGroupText, N && { color: N.textSub }]}>No guides found in this group yet.</Text>
            </View>
          )
        ) : (
          <>
            {parentGroupTiles.length > 0 ? (
              <>
                <Text style={[howToStyles.sectionLabel, N && { color: N.text }]}>Choose a topic</Text>
                <View style={howToStyles.parentTileGrid}>
                  {parentGroupTiles.map((group) => (
                    (() => {
                      const visualSourceName = group.name;
                      return (
                    <TouchableOpacity
                      key={group.name}
                      style={[howToStyles.parentTile, N && { borderColor: N.border }]}
                      onPress={() => {
                        setSelectedParentGroup(group.name);
                        setExpandedGuide(null);
                        setExpandedSection(null);
                      }}
                      activeOpacity={0.88}
                    >
                      <Image
                        source={getParentTileBackground(visualSourceName)}
                        style={howToStyles.parentTileBackgroundImage}
                        contentFit="cover"
                      />
                      <LinearGradient colors={['#0c1f1a33', '#0c1f1a66', '#0c1f1ae6']} locations={[0, 0.45, 1]} style={howToStyles.parentTileOverlay} />
                      <View style={howToStyles.parentTileIconWrap}>
                        <MaterialIcons name={getParentTileIcon(visualSourceName)} size={22} color="#ffffff" />
                      </View>
                      <View>
                        <Text maxFontSizeMultiplier={1.3} style={howToStyles.parentTileTitle}>{group.name}</Text>
                        <Text maxFontSizeMultiplier={1.3} style={howToStyles.parentTileCount}>
                          {`${group.guides.length} ${group.guides.length === 1 ? 'guide' : 'guides'}`}
                        </Text>
                      </View>
                    </TouchableOpacity>
                      );
                    })()
                  ))}
                </View>
              </>
            ) : null}

            {generalGuides.length > 0 ? (
              <>
                <Text style={[howToStyles.sectionLabel, N && { color: N.text }]}>Other guides</Text>
                {generalGuides.map(renderGuideCard)}
              </>
            ) : null}
          </>
        )}

        {/* Disclaimer */}
        <View style={[howToStyles.disclaimer, N && { backgroundColor: N.surface, borderColor: N.border }]}>
          <MaterialIcons name="menu-book" size={14} color={N ? N.textMuted : Colors.textSubtle} />
          <Text style={[howToStyles.disclaimerText, N && { color: N.textMuted }]}>These guides follow the Hanafi school. For personal rulings, always consult a qualified local scholar.</Text>
        </View>
        <View style={{ height: 64 }} />
      </ScrollView>
      {renderImageViewerModal()}
    </>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
});

const howToStyles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  sectionLabel: { ...Typography.titleLarge, color: Colors.forest, marginTop: 12, marginBottom: 4 },
  parentTileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.md,
  },
  parentTile: {
    width: '48.5%',
    aspectRatio: 1,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    justifyContent: 'space-between',
    overflow: 'hidden',
    backgroundColor: '#1a2b25',
    position: 'relative',
  },
  parentTileBackgroundImage: {
    ...StyleSheet.absoluteFillObject,
  },
  parentTileOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(13,22,19,0.48)',
  },
  parentTileIconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(13,22,19,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  parentTileTitle: { fontFamily: Fonts.heading, fontSize: 20, lineHeight: 27, color: '#ffffff' },
  parentTileCount: { fontSize: 14.5, lineHeight: 20, color: '#ffffff' },
  message: { alignItems: 'stretch', gap: 12, paddingVertical: 56 },
  emptyGroupCard: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  emptyGroupText: { fontSize: 16, lineHeight: 23, color: Colors.textSecondary, textAlign: 'center' },
  guideCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.border,
    overflow: 'hidden',
  },
  salahPilotGuideCard: {
    borderRadius: Radius.xl,
    borderColor: '#e3ebe1',
    backgroundColor: '#fbf8ef',
  },
  guideHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: Spacing.md,
  },
  guideIcon: {
    width: 40, height: 40, borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  guideIconSymbol: {
    fontFamily: 'IndopakNastaleeq',
    fontSize: 22,
    lineHeight: 24,
  },
  guideTitle: { fontSize: 17, fontWeight: '600', color: Colors.textPrimary, lineHeight: 24 },
  guideSub: { fontSize: 15, color: Colors.textSecondary, marginTop: 3, lineHeight: 21 },
  guideBody: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, gap: 14 },
  salahPilotHero: {
    borderWidth: 1,
    borderColor: '#e3ebe1',
    borderRadius: Radius.md,
    backgroundColor: '#fbf8ef',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  salahPilotMeta: { fontSize: 14.5, lineHeight: 20, color: Colors.textSecondary },
  salahPilotIntroBand: { paddingTop: 2 },
  introBand: {
    borderLeftWidth: 4, borderRadius: 8,
    backgroundColor: Colors.primarySoft,
    paddingVertical: 12, paddingHorizontal: 14, marginBottom: 2,
  },
  introText: { fontSize: 16, lineHeight: 24, color: Colors.textPrimary },
  sectionBlock: {
    borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md, overflow: 'hidden',
  },
  sectionBlockPilot: {
    borderRadius: Radius.lg,
    borderColor: '#e3ebe1',
    backgroundColor: '#fbf8ef',
  },
  salahPilotSectionPreview: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e3ebe1',
    backgroundColor: '#fbf8ef',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 5,
  },
  salahPilotSectionMeta: { fontSize: 14.5, lineHeight: 20, color: Colors.textSecondary },
  salahPilotPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  salahPilotPreviewBullet: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  salahPilotPreviewText: { flex: 1, fontSize: 15, lineHeight: 21, color: Colors.textPrimary },
  stepsContainer: { paddingHorizontal: 14, paddingVertical: 4, gap: 2 },
  // ── Devotional block (unified for both structured verse + plain arabic panel) ──
  // ── Guidance callout (Note:/Tip:/Important:/…) ──
  // ── Legacy styles kept for backward compatibility ──
  stepMediaList: { gap: 10, marginTop: 6 },
  stepMediaCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    overflow: 'hidden',
  },
  stepMediaCardPilot: {
    borderRadius: Radius.lg,
    borderColor: '#e3ebe1',
    backgroundColor: '#fbf8ef',
  },
  stepMediaImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#e3ebe1',
  },
  stepMediaImageWrap: {
    position: 'relative',
  },
  stepMediaExpandBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(18,32,27,0.78)',
  },
  stepMediaMeta: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 2,
  },
  stepMediaCaption: { fontSize: 15, fontWeight: '500', lineHeight: 21, color: Colors.textPrimary },
  stepMediaHint: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSubtle,
    fontStyle: 'italic',
  },
  viewerRoot: {
    flex: 1,
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.96)',
    paddingTop: 48,
    paddingBottom: 26,
    paddingHorizontal: 12,
    gap: 12,
  },
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.14)',
    paddingBottom: 10,
    minHeight: 46,
  },
  viewerTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  viewerSource: {
    color: '#9ad3bb',
    fontSize: 13,
    marginTop: 2,
  },
  viewerCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  viewerBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerGestureArea: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  viewerImageFrame: {
    borderRadius: Radius.md,
    backgroundColor: '#12201b',
    overflow: 'hidden',
  },
  viewerHint: {
    color: '#dcd8ca',
    fontSize: 13.5,
    textAlign: 'center',
  },
  viewerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 4,
  },
  viewerControlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  viewerControlBtnPrimary: {
    backgroundColor: 'rgba(154,211,187,0.34)',
    borderColor: 'rgba(154,211,187,0.65)',
  },
  notesBlock: {
    backgroundColor: Colors.surfaceAlt, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border, padding: 12, gap: 8,
  },
  notesBlockPilot: {
    borderRadius: Radius.lg,
    paddingVertical: 10,
    borderColor: '#e3ebe1',
    backgroundColor: '#fbf8ef',
  },
  notesHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  notesTitle: { fontSize: 13.5, fontWeight: '600', color: Colors.textSubtle, },
  noteItem: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  noteDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7, flexShrink: 0 },
  noteItemText: { fontSize: 14.5, fontWeight: '400', lineHeight: 21, color: Colors.textSecondary, flex: 1 },
  noteTransliterationText: { fontSize: 13, lineHeight: 18, fontStyle: 'italic', color: Colors.textSubtle },
  disclaimer: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    borderWidth: 1, borderColor: Colors.border, padding: 12, marginTop: 4,
  },
  disclaimerText: { flex: 1, fontSize: 13, fontWeight: '400', lineHeight: 18, color: Colors.textSubtle },
});
