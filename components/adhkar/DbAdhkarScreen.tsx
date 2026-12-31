/**
 * DbAdhkarScreen.tsx
 * Fetches and renders adhkar rows from the database for a given prayer_time,
 * with optional group filtering and enhanced Indo-Pak typography for selected groups.
 *
 * All Supabase calls, business logic, and rendering are preserved exactly.
 */
import React from 'react';
import {
  View,
  ScrollView,
  Modal,
  TouchableOpacity,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Platform,
  UIManager,
} from 'react-native';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RenderHtml from 'react-native-render-html';
import { Chip, Segments } from '@/components/ui/Choice';
import { Colors, Fonts, Radius, Typography } from '@/constants/theme';
import { NIGHT_PALETTE } from '@/constants/nightPalette';
import { TAFSIR_FONT_MAX, TAFSIR_FONT_MIN, TAFSIR_FONT_SCALE_STORAGE_KEY, TAFSIR_FONT_STEP, clampTafsirScale } from '@/constants/tafsirSettings';
import { fetchAdhkarForPrayerTime, AdhkarRow, resolveAdhkarUrduTranslation, translateTextToUrdu } from '@/services/contentService';
import {
  ASR_GROUP_TO_SELECTION,
  BEFORE_FAJR_GROUP_TO_SELECTION,
  DHUHR_GROUP_TO_SELECTION,
  FAJR_GROUP_TO_SELECTION,
  ISHA_GROUP_TO_SELECTION,
  JUMUAH_GROUP_TO_SELECTION,
  MAGHRIB_GROUP_TO_SELECTION,
  resolveGroupSelection,
} from '@/constants/duasGroups';
import { AdhkarSelection } from '@/types/duasTypes';

type EntryLeadVisual =
  | { kind: 'icon'; value: string }
  | { kind: 'text'; value: string };

function normalizeMetaText(value?: string | null): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();
}

function containsHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}

function resolveEntryLeadVisual(
  groupFilter: string | undefined,
  item: Pick<AdhkarRow, 'group_name' | 'title' | 'arabic_title' | 'reference'>,
  salawatGroupName: string | null | undefined,
  position: number
): EntryLeadVisual {
  // Check if this entry belongs to the Salawat group from database
  if (salawatGroupName && item.group_name === salawatGroupName) {
    return { kind: 'text', value: 'ﷺ' };
  }

  const normalized = normalizeMetaText([
    groupFilter,
    item.group_name,
    item.title,
    item.arabic_title,
    item.reference,
  ]
    .filter(Boolean)
    .join(' '));

  if (/(^|\s)(quran|qur an|القران|القرآن)(\s|$)|surah\s*\d+|kahf|yaseen|yasin|waqiah|sajdah|mulk|luqman|imran|الكهف|يس|الواقعة|السجدة|الملك|لقمان|عمران/.test(normalized)) {
    return { kind: 'icon', value: 'menu-book' };
  }

  return { kind: 'text', value: String(position) };
}

// ── Groups that use enhanced Indo-Pak paragraph formatting ───────────────
const ENHANCED_ARABIC_GROUPS = new Set([
  'Wird Abu Bakr bin Salim',
  'Dua after Surah Yaseen',
]);

// ── Props ─────────────────────────────────────────────────────────────────
interface Props {
  prayerTime: AdhkarRow['prayer_time'];
  nightMode: boolean;
  onBack?: () => void;
  groupFilter?: string;
  onOpenSpecialGroup?: (selection: AdhkarSelection) => void;
}

function resolveSpecialSelectionForDbGroup(
  prayerTime: AdhkarRow['prayer_time'],
  groupName: string
): AdhkarSelection | undefined {
  const routeMapByPrayerTime: Partial<Record<string, Record<string, AdhkarSelection>>> = {
    'before-fajr': BEFORE_FAJR_GROUP_TO_SELECTION,
    'after-fajr': FAJR_GROUP_TO_SELECTION,
    'after-dhuhr': DHUHR_GROUP_TO_SELECTION,
    'after-zuhr': DHUHR_GROUP_TO_SELECTION,
    'after-jumuah': JUMUAH_GROUP_TO_SELECTION,
    'after-asr': ASR_GROUP_TO_SELECTION,
    'after-maghrib': MAGHRIB_GROUP_TO_SELECTION,
    'after-isha': ISHA_GROUP_TO_SELECTION,
  };

  const routeMap = routeMapByPrayerTime[prayerTime];
  if (routeMap) {
    const mapped = resolveGroupSelection(routeMap, groupName);
    if (mapped) return mapped;
  }

  const normalized = groupName
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();

  if (/(surah\s*18|kahf|kaaf|khf|kafh|kahaf|khaf|الكهف)/.test(normalized)) return 'kahf-mushaf';
  if (/(dua|dua\s+after|supplication)/.test(normalized) && /(surah\s*36|yaseen|yasin|ya\s*seen|يس)/.test(normalized)) return 'yaseen-dua';
  if (/(surah\s*36|yaseen|yasin|ya\s*seen|يس)/.test(normalized)) return 'yaseen';
  if (/(surah\s*56|waqiah|waqia|waqea|waqeah|الواقعة)/.test(normalized)) return 'waqiah';
  if (/(surah\s*32|sajdah|sajda|sajadah|السجدة)/.test(normalized)) return 'sajdah-mushaf';
  if (/(surah\s*67|mulk|الملك)/.test(normalized)) return 'mulk-mushaf';
  if (/(surah\s*31|luqman|luqmaan|لقمان)/.test(normalized)) return 'luqman-mushaf';
  if (/(last\s*rukoo|last\s*ruku|last\s*rukuu)/.test(normalized) && /(ali?\s*imran|aal\s*imran|al\s*imran|imran|عمران)/.test(normalized)) return 'imran-last-rukoo';
  if (/(ali?\s*imran|aal\s*imran|al\s*imran|عمران)/.test(normalized)) return 'imran-mushaf';

  return undefined;
}

function resolveSpecialSelectionForDbEntry(
  prayerTime: AdhkarRow['prayer_time'],
  item: Pick<AdhkarRow, 'title' | 'arabic_title' | 'group_name' | 'reference'>
): AdhkarSelection | undefined {
  const searchable = [item.title, item.arabic_title, item.group_name, item.reference]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();

  const compact = searchable.replace(/\s+/g, '');

  if (/(surah\s*18|kahf|kaaf|khf|kafh|kahaf|khaf|الكهف)/.test(searchable) || /(k+a*h+f|k+h+f)/.test(compact)) {
    return 'kahf-mushaf';
  }
  if (/(dua|dua\s+after|supplication)/.test(searchable) && /(surah\s*36|yaseen|yasin|ya\s*seen|يس)/.test(searchable)) {
    return 'yaseen-dua';
  }
  if (/(surah\s*36|yaseen|yasin|ya\s*seen|يس)/.test(searchable)) {
    return 'yaseen';
  }
  if (/(surah\s*56|waqiah|waqia|waqea|waqeah|الواقعة)/.test(searchable)) {
    return 'waqiah';
  }
  if (/(surah\s*32|sajdah|sajda|sajadah|السجدة)/.test(searchable)) {
    return 'sajdah-mushaf';
  }
  if (/(surah\s*67|mulk|الملك)/.test(searchable)) {
    return 'mulk-mushaf';
  }
  if (/(surah\s*31|luqman|luqmaan|لقمان)/.test(searchable)) {
    return 'luqman-mushaf';
  }
  if (/(last\s*rukoo|last\s*ruku|last\s*rukuu)/.test(searchable) && /(ali?\s*imran|aal\s*imran|al\s*imran|imran|عمران)/.test(searchable)) {
    return 'imran-last-rukoo';
  }
  if (/(ali?\s*imran|aal\s*imran|al\s*imran|عمران)/.test(searchable)) {
    return 'imran-mushaf';
  }

  return resolveSpecialSelectionForDbGroup(prayerTime, item.group_name ?? '');
}

export function DbAdhkarScreen({
  prayerTime,
  nightMode,
  onBack,
  groupFilter,
  onOpenSpecialGroup,
}: Props) {
  const { width } = useWindowDimensions();
  const isCompactPhone = width < 390;
  const N = nightMode ? NIGHT_PALETTE : null;
  const useEnhancedFont = !!(groupFilter && ENHANCED_ARABIC_GROUPS.has(groupFilter));

  const [adhkar, setAdhkar] = React.useState<AdhkarRow[]>([]);
  const [salawatGroupName, setSalawatGroupName] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [expandedById, setExpandedById] = React.useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>({});
  const [urduById, setUrduById] = React.useState<Record<string, boolean>>({});
  const [urduFallbackById, setUrduFallbackById] = React.useState<Record<string, string>>({});
  const [urduLoadingById, setUrduLoadingById] = React.useState<Record<string, boolean>>({});
  const [benefitsOverlayItemId, setBenefitsOverlayItemId] = React.useState<string | null>(null);
  const [tafsirOverlayItemId, setTafsirOverlayItemId] = React.useState<string | null>(null);
  const [urduBenefitsFallbackById, setUrduBenefitsFallbackById] = React.useState<Record<string, string>>({});
  const [urduBenefitsLoadingById, setUrduBenefitsLoadingById] = React.useState<Record<string, boolean>>({});
  const [urduTafsirFallbackById, setUrduTafsirFallbackById] = React.useState<Record<string, string>>({});
  const [urduTafsirLoadingById, setUrduTafsirLoadingById] = React.useState<Record<string, boolean>>({});
  const [transliterationById, setTransliterationById] = React.useState<Record<string, boolean>>({});
  const [tafsirFontScaleByLang, setTafsirFontScaleByLang] = React.useState<{ en: number; ur: number }>({ en: 1, ur: 1 });
  const [tafsirScaleLoaded, setTafsirScaleLoaded] = React.useState(false);

  React.useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  React.useEffect(() => {
    let mounted = true;
    const loadTafsirSettings = async () => {
      try {
        const raw = await AsyncStorage.getItem(TAFSIR_FONT_SCALE_STORAGE_KEY);
        if (!mounted) return;

        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Record<'en' | 'ur', number>>;
          setTafsirFontScaleByLang({
            en: clampTafsirScale(parsed.en ?? 1),
            ur: clampTafsirScale(parsed.ur ?? 1),
          });
        }
      } catch {
        // Keep defaults if persisted settings are unavailable.
      } finally {
        if (mounted) setTafsirScaleLoaded(true);
      }
    };

    void loadTafsirSettings();
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    if (!tafsirScaleLoaded) return;
    void AsyncStorage.setItem(TAFSIR_FONT_SCALE_STORAGE_KEY, JSON.stringify(tafsirFontScaleByLang)).catch(() => {
      // Best-effort persistence only.
    });
  }, [tafsirScaleLoaded, tafsirFontScaleByLang]);

  React.useEffect(() => {
    setLoading(true);
    fetchAdhkarForPrayerTime(prayerTime).then((rows) => {
      // Detect Salawat group from database
      let foundSalawatGroup: string | null = null;
      for (const row of rows) {
        if (row.group_name) {
          const normalized = normalizeMetaText(row.group_name);
          if (/(salawat|salawaat|salat|salaat|salaah|durud|durood|darood|صلوات)/.test(normalized)) {
            foundSalawatGroup = row.group_name;
            break;
          }
        }
      }
      setSalawatGroupName(foundSalawatGroup);

      const filtered = groupFilter ? rows.filter(r => r.group_name === groupFilter) : rows;
      setAdhkar(filtered);

      // Auto-expand all groups on load
      const groups: Record<string, boolean> = {};
      filtered.forEach(r => { if (r.group_name) groups[r.group_name] = true; });
      setExpandedGroups(groups);
      // Keep cards collapsed by default; user can tap to expand.
      setExpandedById({});
      setUrduById({});
      setUrduFallbackById({});
      setUrduLoadingById({});
      setBenefitsOverlayItemId(null);
      setTafsirOverlayItemId(null);
      setUrduBenefitsFallbackById({});
      setUrduBenefitsLoadingById({});
      setUrduTafsirFallbackById({});
      setUrduTafsirLoadingById({});
      setTransliterationById({});
      setLoading(false);
    });
  }, [prayerTime, groupFilter]);

  const resolveEnglishTranslationSource = React.useCallback((item: AdhkarRow): string => {
    const direct = (item.translation ?? '').trim();
    if (direct) return direct;

    const fromSections = (item.sections ?? [])
      .map((sec) => (sec.translation ?? '').trim())
      .filter(Boolean)
      .join('\n\n');

    return fromSections;
  }, []);

  const prefetchUrduForItem = React.useCallback(async (item: AdhkarRow): Promise<string> => {
    const dbUrdu = resolveAdhkarUrduTranslation(item);
    if (dbUrdu) return dbUrdu;

    const cached = (urduFallbackById[item.id] ?? '').trim();
    if (cached) return cached;

    if (urduLoadingById[item.id]) return '';

    const english = resolveEnglishTranslationSource(item);
    if (!english) return '';

    setUrduLoadingById(prev => ({ ...prev, [item.id]: true }));
    const translated = await translateTextToUrdu(english);
    setUrduLoadingById(prev => ({ ...prev, [item.id]: false }));

    if (!translated) return '';

    setUrduFallbackById(prev => ({ ...prev, [item.id]: translated }));
    return translated;
  }, [resolveEnglishTranslationSource, urduFallbackById, urduLoadingById]);

  const ensureUrduBenefits = React.useCallback(async (id: string, plainText: string) => {
    const cached = (urduBenefitsFallbackById[id] ?? '').trim();
    if (cached) return;
    if (urduBenefitsLoadingById[id] || !plainText) return;
    setUrduBenefitsLoadingById(prev => ({ ...prev, [id]: true }));
    const translated = await translateTextToUrdu(plainText);
    setUrduBenefitsLoadingById(prev => ({ ...prev, [id]: false }));
    if (translated) {
      setUrduBenefitsFallbackById(prev => ({ ...prev, [id]: translated }));
    }
  }, [urduBenefitsFallbackById, urduBenefitsLoadingById]);

  const ensureUrduTafsir = React.useCallback(async (id: string, plainText: string) => {
    const cached = (urduTafsirFallbackById[id] ?? '').trim();
    if (cached) return;
    if (urduTafsirLoadingById[id] || !plainText) return;
    setUrduTafsirLoadingById(prev => ({ ...prev, [id]: true }));
    const translated = await translateTextToUrdu(plainText);
    setUrduTafsirLoadingById(prev => ({ ...prev, [id]: false }));
    if (translated) {
      setUrduTafsirFallbackById(prev => ({ ...prev, [id]: translated }));
    }
  }, [urduTafsirFallbackById, urduTafsirLoadingById]);

  const handleUrduToggle = React.useCallback(async (item: AdhkarRow) => {
    if (urduById[item.id]) {
      setUrduById(prev => ({ ...prev, [item.id]: false }));
      return;
    }

    const dbUrdu = resolveAdhkarUrduTranslation(item);
    const fallbackUrdu = (urduFallbackById[item.id] ?? '').trim();
    const hasUrdu = !!(dbUrdu || fallbackUrdu);

    const rawBenefits = (item.benefits ?? item.description ?? '').trim();
    const plainBenefits = containsHtml(rawBenefits) ? rawBenefits.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : rawBenefits;
    const rawTafsir = (item.tafsir ?? '').trim();
    const plainTafsir = containsHtml(rawTafsir) ? rawTafsir.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : rawTafsir;

    if (!hasUrdu) {
      await prefetchUrduForItem(item);
    }
    if (plainBenefits) {
      await ensureUrduBenefits(item.id, plainBenefits);
    }
    if (plainTafsir) {
      await ensureUrduTafsir(item.id, plainTafsir);
    }

    setUrduById(prev => ({ ...prev, [item.id]: true }));
  }, [ensureUrduBenefits, ensureUrduTafsir, prefetchUrduForItem, urduById, urduFallbackById]);

  const handleOpenTafsirOverlay = React.useCallback(async (item: AdhkarRow, plainText: string) => {
    if (!!urduById[item.id] && plainText) {
      await ensureUrduTafsir(item.id, plainText);
    }
    setTafsirOverlayItemId(item.id);
  }, [ensureUrduTafsir, urduById]);

  const handleCloseTafsirOverlay = React.useCallback(() => {
    setTafsirOverlayItemId(null);
  }, []);

  const handleOpenBenefitsOverlay = React.useCallback(async (item: AdhkarRow, plainText: string) => {
    if (!!urduById[item.id] && plainText) {
      await ensureUrduBenefits(item.id, plainText);
    }
    setBenefitsOverlayItemId(item.id);
  }, [ensureUrduBenefits, urduById]);

  const handleCloseBenefitsOverlay = React.useCallback(() => {
    setBenefitsOverlayItemId(null);
  }, []);

  // ── Loading state ─────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={styles.centred}>
        <Text style={{ color: N ? N.textSub : Colors.textSecondary, fontSize: 16 }}>Loading…</Text>
      </View>
    );
  }

  // ── Empty state ───────────────────────────────────────────────────────
  if (adhkar.length === 0) {
    return (
      <View style={styles.centred}>
        <Text style={{ color: N ? N.textSub : Colors.textSecondary, fontSize: 16, lineHeight: 24, textAlign: 'center', paddingHorizontal: 20 }}>
          We could not load these just now. Please try again shortly.
        </Text>
      </View>
    );
  }

  // ── Group items by group_name, ordered by group_order then display_order ──
  const groupMap = new Map<string, { order: number; items: AdhkarRow[] }>();
  const ungrouped: AdhkarRow[] = [];

  adhkar.forEach(item => {
    if (item.group_name) {
      if (!groupMap.has(item.group_name)) {
        groupMap.set(item.group_name, { order: item.group_order, items: [] });
      }
      groupMap.get(item.group_name)!.items.push(item);
    } else {
      ungrouped.push(item);
    }
  });

  const sortedGroups = Array.from(groupMap.entries()).sort((a, b) => a[1].order - b[1].order);
  const toggleGroup = (name: string) =>
    setExpandedGroups(prev => ({ ...prev, [name]: !prev[name] }));

  const showFlat = !!groupFilter || sortedGroups.length <= 1;
  const flatItems = showFlat
    ? [...ungrouped, ...sortedGroups.flatMap(([, { items }]) => items)]
    : [];

  // ── Item renderer ─────────────────────────────────────────────────────
  const renderItem = (item: AdhkarRow, index: number) => {
    const isOpen = !!expandedById[item.id];
    const isTransliterationOpen = !!transliterationById[item.id];
    const arabicFontSize = isCompactPhone ? 26 : 28;
    const arabicLineHeight = isCompactPhone ? 58 : 62;
    const itemBenefits = (item.benefits ?? item.description ?? '').trim();
    const hasBenefits = itemBenefits.length > 0;
    const benefitsIsHtml = hasBenefits && containsHtml(itemBenefits);
    const itemBenefitsPlain = benefitsIsHtml ? itemBenefits.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : itemBenefits;
    const itemTafsir = (item.tafsir ?? '').trim();
    const hasTafsir = itemTafsir.length > 0;
    const tafsirIsHtml = hasTafsir && containsHtml(itemTafsir);
    const itemTafsirPlain = tafsirIsHtml ? itemTafsir.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : itemTafsir;
    const isUrduBenefitsLoading = !!urduBenefitsLoadingById[item.id];
    const isUrduTafsirLoading = !!urduTafsirLoadingById[item.id];
    const dbUrduTranslation = resolveAdhkarUrduTranslation(item);
    const fallbackUrduTranslation = (urduFallbackById[item.id] ?? '').trim();
    const urduTranslation = dbUrduTranslation || fallbackUrduTranslation;
    const hasUrduTranslation = urduTranslation.length > 0;
    const isUrduLoading = !!urduLoadingById[item.id];
    const englishTranslationSource = resolveEnglishTranslationSource(item);
    const hasEnglishTranslation = englishTranslationSource.length > 0;
    const canResolveUrdu = hasUrduTranslation || hasEnglishTranslation;
    const itemBadge = (item.card_badge ?? '').trim();
    const showUrdu = !!urduById[item.id] && hasUrduTranslation;
    const isLanguageSwitchLoading = isUrduLoading || isUrduBenefitsLoading || isUrduTafsirLoading;
    const selectedTranslation = showUrdu ? urduTranslation : englishTranslationSource;
    const itemLeadVisual = resolveEntryLeadVisual(groupFilter, item, salawatGroupName, index + 1);

    const arabicParas = useEnhancedFont
      ? item.arabic.split('\n').map(l => l.trim()).filter(Boolean)
      : [item.arabic];
    const transParas = useEnhancedFont && item.translation
      ? item.translation.split('\n').map(l => l.trim()).filter(Boolean)
      : [];
    const translitParas = useEnhancedFont && item.transliteration
      ? item.transliteration.split('\n').map(l => l.trim()).filter(Boolean)
      : [];
    const hasSectionTransliteration = !!item.sections?.some((sec) => !!sec.transliteration?.trim());
    const hasSectionTranslation = !!item.sections?.some((sec) => !!sec.translation?.trim());
    const hasTransliteration = !!(
      item.transliteration?.trim() ||
      translitParas.length > 0 ||
      hasSectionTransliteration
    );
    const hasTranslation = !!(
      item.translation?.trim() ||
      transParas.length > 0 ||
      hasSectionTranslation ||
      canResolveUrdu
    );

    const controls = hasTranslation || hasTransliteration ? (
      <View style={styles.controls}>
        {hasTranslation && canResolveUrdu ? (
          <Segments
            night={nightMode}
            onChange={(language) => {
              if (language === 'en') setUrduById((prev) => ({ ...prev, [item.id]: false }));
              else if (!showUrdu) void handleUrduToggle(item);
            }}
            options={[{ value: 'en', label: 'English' }, { value: 'ur', label: isLanguageSwitchLoading ? 'اردو…' : 'اردو', urdu: true }]}
            value={showUrdu ? 'ur' : 'en'}
          />
        ) : null}
        {hasTransliteration ? (
          <Chip
            label={isTransliterationOpen ? 'Hide transliteration' : 'Show transliteration'}
            night={nightMode}
            onPress={() => setTransliterationById((prev) => ({ ...prev, [item.id]: !prev[item.id] }))}
          />
        ) : null}
      </View>
    ) : null;
    const arabicStyle = [styles.arabicText, { fontSize: arabicFontSize, lineHeight: arabicLineHeight }, N && { color: N.text }];
    const translitStyle = [styles.translit, N && { color: N.textSub }];
    const translationStyle = [styles.translation, N && { color: N.text }];
    const rule = <View style={[styles.rule, N && { backgroundColor: N.border }]} />;

    return (
      <View key={item.id} style={[styles.itemCard, N && { backgroundColor: N.surface, borderColor: N.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          style={({ pressed }) => [styles.itemHeader, pressed && styles.pressed]}
          onPress={() => {
            const specialSelection = onOpenSpecialGroup
              ? resolveSpecialSelectionForDbEntry(prayerTime, item)
              : undefined;

            if (specialSelection && onOpenSpecialGroup) {
              onOpenSpecialGroup(specialSelection);
              return;
            }

            setExpandedById((prev) => {
              const nextOpen = !prev[item.id];
              if (nextOpen) {
                void prefetchUrduForItem(item);
              }
              return {
                ...prev,
                [item.id]: nextOpen,
              };
            });
          }}
        >
          <View style={[styles.itemDot, N && { backgroundColor: N.surfaceAlt }]}>
            {itemLeadVisual.kind === 'text' ? (
              <Text maxFontSizeMultiplier={1.2} style={[styles.itemDotText, N && { color: N.accent }]}>{itemLeadVisual.value}</Text>
            ) : (
              <MaterialIcons name={itemLeadVisual.value as any} size={20} color={N ? N.accent : Colors.primary} />
            )}
          </View>
          <View style={styles.itemHeaderBody}>
            <Text style={[styles.itemTitle, N && { color: N.text }]}>{item.title}</Text>
            {itemBadge ? <Text style={[styles.badgeText, N && { color: N.gold }]}>{itemBadge}</Text> : null}
            {item.arabic_title ? (
              <Text style={[styles.itemArabicTitle, N && { color: N.textSub }]}>{item.arabic_title}</Text>
            ) : null}
          </View>
          <MaterialIcons name={isOpen ? 'expand-less' : 'expand-more'} size={26} color={N ? N.textSub : Colors.primary} />
        </Pressable>

        {hasBenefits ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => { void handleOpenBenefitsOverlay(item, itemBenefitsPlain); }}
            style={({ pressed }) => [styles.more, N && { borderTopColor: N.border }, pressed && styles.pressed]}
          >
            <Text style={[styles.moreText, styles.gold, N && { color: N.gold }]}>Benefits</Text>
            <MaterialIcons name="chevron-right" size={22} color={N ? N.gold : Colors.goldInk} />
          </Pressable>
        ) : null}

        {isOpen ? (
          <View style={[styles.itemBody, N && { borderTopColor: N.border }]}>
            {controls}
            {useEnhancedFont ? (
              arabicParas.map((para, pi) => (
                <View key={pi} style={styles.para}>
                  {pi > 0 ? rule : null}
                  <Text style={arabicStyle}>{para}</Text>
                  {isTransliterationOpen && translitParas[pi] ? <Text style={translitStyle}>{translitParas[pi]}</Text> : null}
                  {hasTranslation && !showUrdu && transParas[pi] ? <Text style={translationStyle}>{transParas[pi]}</Text> : null}
                  {hasTranslation && showUrdu && pi === 0 && selectedTranslation ? (
                    <Text style={[...translationStyle, styles.translationUrdu]}>{selectedTranslation}</Text>
                  ) : null}
                </View>
              ))
            ) : (
              <View style={styles.para}>
                <Text style={arabicStyle}>{item.arabic}</Text>
                {item.sections ? item.sections.map((sec, si) => (
                  <View key={si} style={styles.para}>
                    {rule}
                    {sec.heading ? <Text style={[styles.sectionHeading, N && { color: N.text }]}>{sec.heading}</Text> : null}
                    <Text style={arabicStyle}>{sec.arabic}</Text>
                    {isTransliterationOpen && sec.transliteration ? <Text style={translitStyle}>{sec.transliteration}</Text> : null}
                    {hasTranslation && !showUrdu && sec.translation ? <Text style={translationStyle}>{sec.translation}</Text> : null}
                  </View>
                )) : null}
                {isTransliterationOpen && item.transliteration ? <Text style={translitStyle}>{item.transliteration}</Text> : null}
                {hasTranslation && selectedTranslation ? (
                  <>
                    {rule}
                    <Text style={[...translationStyle, showUrdu && styles.translationUrdu]}>{selectedTranslation}</Text>
                  </>
                ) : null}
              </View>
            )}
            {item.reference ? <Text style={[styles.refLabel, N && { color: N.textSub }]}>{item.reference}</Text> : null}
          </View>
        ) : null}

        {isOpen && hasTafsir ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => { void handleOpenTafsirOverlay(item, itemTafsirPlain); }}
            style={({ pressed }) => [styles.more, N && { borderTopColor: N.border }, pressed && styles.pressed]}
          >
            <Text style={[styles.moreText, N && { color: N.accent }, showUrdu && styles.moreUrdu]}>{showUrdu ? 'تفسیر' : 'Tafsir'}</Text>
            <MaterialIcons name="chevron-right" size={22} color={N ? N.accent : Colors.primary} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  const totalCount = adhkar.length;
  const benefitsOverlayItem = benefitsOverlayItemId
    ? (adhkar.find((row) => row.id === benefitsOverlayItemId) ?? null)
    : null;
  const overlayBenefits = (benefitsOverlayItem?.benefits ?? benefitsOverlayItem?.description ?? '').trim();
  const overlayBenefitsIsHtml = containsHtml(overlayBenefits);
  const overlayUrduBenefits = benefitsOverlayItem ? (urduBenefitsFallbackById[benefitsOverlayItem.id] ?? '').trim() : '';
  const overlayBenefitsUrduMode = !!(benefitsOverlayItem && urduById[benefitsOverlayItem.id]);
  const overlayShowUrduBenefits = !!(benefitsOverlayItem && urduById[benefitsOverlayItem.id] && overlayUrduBenefits);
  const overlayIsUrduBenefitsLoading = !!(benefitsOverlayItem && urduBenefitsLoadingById[benefitsOverlayItem.id]);

  const overlayItem = tafsirOverlayItemId
    ? (adhkar.find((row) => row.id === tafsirOverlayItemId) ?? null)
    : null;
  const overlayTafsir = (overlayItem?.tafsir ?? '').trim();
  const overlayTafsirIsHtml = containsHtml(overlayTafsir);
  const overlayUrduTafsir = overlayItem ? (urduTafsirFallbackById[overlayItem.id] ?? '').trim() : '';
  const overlayTafsirUrduMode = !!(overlayItem && urduById[overlayItem.id]);
  const overlayShowUrdu = !!(overlayItem && urduById[overlayItem.id] && overlayUrduTafsir);
  const overlayIsUrduLoading = !!(overlayItem && urduTafsirLoadingById[overlayItem.id]);
  const activeTafsirScale = overlayTafsirUrduMode ? tafsirFontScaleByLang.ur : tafsirFontScaleByLang.en;
  const activeTafsirScaleLang: 'en' | 'ur' = overlayTafsirUrduMode ? 'ur' : 'en';
  const canTafsirZoomOut = activeTafsirScale > TAFSIR_FONT_MIN + 0.001;
  const canTafsirZoomIn = activeTafsirScale < TAFSIR_FONT_MAX - 0.001;
  const scaledTafsirBodyTextStyle = overlayTafsirUrduMode
    ? {
        fontSize: Math.round(21 * activeTafsirScale),
        lineHeight: Math.round(46 * activeTafsirScale),
      }
    : {
        fontSize: Math.round(16.5 * activeTafsirScale),
        lineHeight: Math.round(27 * activeTafsirScale),
      };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 12 }}
      >
        {!groupFilter ? <Text style={[styles.headerLineText, N && { color: N.textSub }]}>{totalCount === 1 ? '1 dhikr' : `${totalCount} adhkar`}</Text> : null}

        {showFlat ? (
          flatItems.map(renderItem)
        ) : (
          <>
            {ungrouped.map(renderItem)}
            {sortedGroups.map(([groupName, { items }]) => {
              const isGroupOpen = expandedGroups[groupName] !== false;
              return (
                <View key={groupName} style={styles.groupItems}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isGroupOpen }}
                    style={({ pressed }) => [styles.groupHeader, pressed && styles.pressed]}
                    onPress={() => toggleGroup(groupName)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.groupTitle, N && { color: N.text }]}>{groupName}</Text>
                      <Text style={[styles.groupCount, N && { color: N.textSub }]}>{items.length === 1 ? '1 dua' : `${items.length} duas`}</Text>
                    </View>
                    <MaterialIcons name={isGroupOpen ? 'expand-less' : 'expand-more'} size={26} color={N ? N.textSub : Colors.primary} />
                  </Pressable>
                  {isGroupOpen ? items.map(renderItem) : null}
                </View>
              );
            })}
          </>
        )}

        <View style={{ height: 24 }} />
      </ScrollView>

      <Modal
        visible={!!benefitsOverlayItem}
        animationType="slide"
        transparent
        onRequestClose={handleCloseBenefitsOverlay}
      >
        <View style={styles.overlayBackdrop}>
          <Pressable style={styles.overlayDismissZone} onPress={handleCloseBenefitsOverlay} />
          <View style={[styles.overlaySheet, N && { backgroundColor: N.surface, borderColor: N.border }]}>
            <View style={styles.overlayHeader}>
              <View style={{ flex: 1 }}>
                {overlayBenefitsUrduMode ? <Text style={[styles.overlayTitleUrdu, N && { color: N.text }]}>فوائد</Text> : null}
                {!overlayBenefitsUrduMode ? <Text style={[styles.overlayTitleEn, N && { color: N.text }]}>Benefits</Text> : null}
              </View>
              <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button" style={styles.overlayCloseBtn} onPress={handleCloseBenefitsOverlay} activeOpacity={0.85}>
                <MaterialIcons name="close" size={24} color={N ? N.text : Colors.forest} />
              </TouchableOpacity>
            </View>

            <ScrollView nestedScrollEnabled style={styles.overlayScroll} contentContainerStyle={styles.overlayScrollContent}>
              {overlayShowUrduBenefits ? (
                <Text style={[styles.insightUrduText, N && { color: N.text }]}>{overlayUrduBenefits}</Text>
              ) : (benefitsOverlayItem && urduById[benefitsOverlayItem.id] && overlayIsUrduBenefitsLoading) ? (
                <Text style={[styles.insightUrduText, N && { color: N.textMuted }]}>ترجمہ تیار کیا جا رہا ہے…</Text>
              ) : overlayBenefitsIsHtml ? (
                <RenderHtml
                  systemFonts={HTML_FONTS}
                  contentWidth={Math.max(240, width - 56)}
                  source={{ html: overlayBenefits }}
                  baseStyle={{ color: N ? N.text : Colors.textPrimary, fontFamily: Fonts.regular, fontSize: 16.5, lineHeight: 27 }}
                  tagsStyles={{ p: { marginTop: 0, marginBottom: 8 }, li: { marginBottom: 4 }, ul: { marginTop: 0, marginBottom: 8, paddingLeft: 18 }, ol: { marginTop: 0, marginBottom: 8, paddingLeft: 18 }, strong: { fontFamily: Fonts.semibold, fontWeight: 'normal' }, em: { fontStyle: 'italic' } }}
                />
              ) : (
                <Text style={[styles.benefitsText, N && { color: N.textSub }]}>{overlayBenefits || 'No benefits available.'}</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!overlayItem}
        animationType="slide"
        transparent
        onRequestClose={handleCloseTafsirOverlay}
      >
        <View style={styles.overlayBackdrop}>
          <Pressable style={styles.overlayDismissZone} onPress={handleCloseTafsirOverlay} />
          <View style={[styles.overlaySheet, N && { backgroundColor: N.surface, borderColor: N.border }]}> 
            <View style={styles.overlayHeader}>
              <View style={{ flex: 1 }}>
                {overlayTafsirUrduMode ? <Text style={[styles.overlayTitleUrdu, N && { color: N.text }]}>تفسیر</Text> : null}
                {!overlayTafsirUrduMode ? <Text style={[styles.overlayTitleEn, N && { color: N.text }]}>Tafsir</Text> : null}
              </View>
              <View style={styles.overlayHeaderActions}>
                <View style={styles.overlayZoomGroup}>
                  <TouchableOpacity
                    accessibilityLabel="Smaller text"
                    style={[styles.overlayZoomBtn, N && { borderColor: N.border, backgroundColor: N.surfaceAlt }, !canTafsirZoomOut && styles.overlayZoomBtnDisabled]}
                    disabled={!canTafsirZoomOut}
                    onPress={() => {
                      setTafsirFontScaleByLang((prev) => ({
                        ...prev,
                        [activeTafsirScaleLang]: clampTafsirScale((prev[activeTafsirScaleLang] ?? 1) - TAFSIR_FONT_STEP),
                      }));
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.overlayZoomBtnText, N && { color: N.text }]}>−</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityLabel="Larger text"
                    style={[styles.overlayZoomBtn, N && { borderColor: N.border, backgroundColor: N.surfaceAlt }, !canTafsirZoomIn && styles.overlayZoomBtnDisabled]}
                    disabled={!canTafsirZoomIn}
                    onPress={() => {
                      setTafsirFontScaleByLang((prev) => ({
                        ...prev,
                        [activeTafsirScaleLang]: clampTafsirScale((prev[activeTafsirScaleLang] ?? 1) + TAFSIR_FONT_STEP),
                      }));
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.overlayZoomBtnText, N && { color: N.text }]}>+</Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button" style={styles.overlayCloseBtn} onPress={handleCloseTafsirOverlay} activeOpacity={0.85}>
                  <MaterialIcons name="close" size={24} color={N ? N.text : Colors.forest} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView nestedScrollEnabled style={styles.overlayScroll} contentContainerStyle={styles.overlayScrollContent}>
              {overlayShowUrdu ? (
                <Text style={[styles.insightUrduText, scaledTafsirBodyTextStyle, N && { color: N.text }]}>{overlayUrduTafsir}</Text>
              ) : (overlayItem && urduById[overlayItem.id] && overlayIsUrduLoading) ? (
                <Text style={[styles.insightUrduText, scaledTafsirBodyTextStyle, N && { color: N.textMuted }]}>ترجمہ تیار کیا جا رہا ہے…</Text>
              ) : overlayTafsirIsHtml ? (
                <RenderHtml
                  systemFonts={HTML_FONTS}
                  contentWidth={Math.max(240, width - 64)}
                  source={{ html: overlayTafsir }}
                  baseStyle={{ color: N ? N.text : Colors.textPrimary, fontFamily: Fonts.regular, ...scaledTafsirBodyTextStyle }}
                  tagsStyles={{ p: { marginTop: 0, marginBottom: 8 }, li: { marginBottom: 4 }, ul: { marginTop: 0, marginBottom: 8, paddingLeft: 18 }, ol: { marginTop: 0, marginBottom: 8, paddingLeft: 18 }, strong: { fontFamily: Fonts.semibold, fontWeight: 'normal' }, em: { fontStyle: 'italic' } }}
                />
              ) : (
                <Text style={[styles.benefitsText, scaledTafsirBodyTextStyle, N && { color: N.textSub }]}>{overlayTafsir || 'No tafsir available.'}</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
const HTML_FONTS = [Fonts.regular, Fonts.semibold, 'UrduNastaliq', 'MarwanIndoPak'];

const arabicFace = { fontFamily: 'MarwanIndoPak', writingDirection: 'rtl', textAlign: 'right', includeFontPadding: false } as const;
const urduFace = { fontFamily: 'UrduNastaliq', writingDirection: 'rtl', textAlign: 'right', includeFontPadding: false } as const;

const styles = StyleSheet.create({
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  pressed: { opacity: 0.65 },
  headerLineText: { color: Colors.textSecondary, fontSize: 15.5, lineHeight: 22 },

  itemCard: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, overflow: 'hidden' },
  itemHeader: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  itemHeaderBody: { flex: 1, gap: 2 },
  itemDot: { width: 40, height: 40, borderRadius: Radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.band },
  itemDotText: { width: 40, fontFamily: Fonts.semibold, color: Colors.primary, fontSize: 16, lineHeight: 24, textAlign: 'center', fontVariant: ['tabular-nums'] },
  itemTitle: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 17, lineHeight: 25 },
  itemArabicTitle: { ...arabicFace, color: Colors.textSecondary, fontSize: 21, lineHeight: 44 },
  badgeText: { fontFamily: Fonts.medium, color: Colors.goldInk, fontSize: 14, lineHeight: 20 },
  itemBody: { gap: 18, marginHorizontal: 14, paddingTop: 14, paddingBottom: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderStrong },
  more: {
    minHeight: 48, flexDirection: 'row', alignItems: 'center', marginHorizontal: 14,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.borderStrong,
  },
  moreText: { flex: 1, fontFamily: Fonts.medium, color: Colors.primary, fontSize: 15.5, lineHeight: 22 },
  moreUrdu: { ...urduFace, textAlign: 'left', fontSize: 18, lineHeight: 40 },
  gold: { color: Colors.goldInk },

  controls: { gap: 10 },
  para: { gap: 14 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.borderStrong },
  sectionHeading: { fontFamily: Fonts.semibold, color: Colors.forest, fontSize: 16, lineHeight: 23 },
  arabicText: { ...arabicFace, color: Colors.textPrimary },
  translit: { color: Colors.textSecondary, fontSize: 16, lineHeight: 26, fontStyle: 'italic' },
  translation: { color: Colors.textPrimary, fontSize: 16.5, lineHeight: 27 },
  translationUrdu: { ...urduFace, fontSize: 21, lineHeight: 46 },
  refLabel: { color: Colors.textSecondary, fontSize: 14.5, lineHeight: 21 },

  groupItems: { gap: 12 },
  groupHeader: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 },
  groupTitle: { ...Typography.titleLarge, color: Colors.forest },
  groupCount: { color: Colors.textSecondary, fontSize: 14.5, lineHeight: 20 },

  overlayBackdrop: { flex: 1, justifyContent: 'center', padding: 16, backgroundColor: 'rgba(13,22,19,0.6)' },
  overlayDismissZone: { ...StyleSheet.absoluteFillObject },
  overlaySheet: { maxHeight: '88%', paddingHorizontal: 18, paddingTop: 8, paddingBottom: 16, borderRadius: 16, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.background },
  overlayHeader: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  overlayHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  overlayZoomGroup: { flexDirection: 'row', gap: 8 },
  overlayZoomBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface },
  overlayZoomBtnDisabled: { opacity: 0.4 },
  overlayZoomBtnText: { width: 42, fontFamily: Fonts.semibold, color: Colors.forest, fontSize: 21, lineHeight: 28, textAlign: 'center' },
  overlayTitleEn: { ...Typography.titleLarge, color: Colors.forest },
  overlayTitleUrdu: { ...urduFace, color: Colors.forest, fontSize: 22, lineHeight: 48 },
  overlayCloseBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  overlayScroll: { flexGrow: 0 },
  overlayScrollContent: { paddingBottom: 12 },
  benefitsText: { color: Colors.textPrimary, fontSize: 16.5, lineHeight: 27 },
  insightUrduText: { ...urduFace, color: Colors.textPrimary, fontSize: 21, lineHeight: 46 },
});
