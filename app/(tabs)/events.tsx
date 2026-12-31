import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Pressable,
  Linking,
  useWindowDimensions,
} from 'react-native';
import CalendarDays from 'lucide-react-native/dist/esm/icons/calendar-days';
import ChevronRight from 'lucide-react-native/dist/esm/icons/chevron-right';
import Clock from 'lucide-react-native/dist/esm/icons/clock';
import ExternalLink from 'lucide-react-native/dist/esm/icons/external-link';
import UserRound from 'lucide-react-native/dist/esm/icons/user-round';
import X from 'lucide-react-native/dist/esm/icons/x';
import { Chip, Segments } from '@/components/ui/Choice';
import { HeaderButton, ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import RenderHtml from 'react-native-render-html';
import { Colors, Fonts, Night, Radius, Typography } from '@/constants/theme';
import {
  MOCK_EVENTS,
  MasjidEvent,
  getEventCategoryLabel,
} from '@/services/eventsService';
import {
  fetchAnnouncementsWithMeta,
  AnnouncementRow,
  AnnouncementFetchMeta,
} from '@/services/contentService';
import { useNightMode } from '@/hooks/useNightMode';

type LanguageMode = 'en' | 'ur';

const EVENTS_LANGUAGE_STORAGE_KEY = '@events_language_mode_v1';

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'ur', label: 'اردو', urdu: true },
] as const;

const HTML_FONTS = [Fonts.regular, Fonts.semibold, 'UrduNastaliq', 'UrduNastaliqBold'];

/** A post this old, unless pinned, sits under "Earlier notices" so it isn't taken for news. */
const EARLIER_AFTER_MS = 90 * 24 * 60 * 60 * 1000;

function isEarlier(announcement: AnnouncementRow): boolean {
  const published = Date.parse(announcement.published_at || '');
  return !announcement.pinned && Number.isFinite(published) && Date.now() - published > EARLIER_AFTER_MS;
}

/** The portal's posts mark bold words with single asterisks. */
function boldParts(value: string): { text: string; bold: boolean }[] {
  return value.split(/(\*[^*\n]+\*)/).filter(Boolean).map((part) => {
    const bold = part.length > 2 && part.startsWith('*') && part.endsWith('*');
    return { text: bold ? part.slice(1, -1) : part, bold };
  });
}

function asTrimmed(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function containsHtml(value: string | null | undefined): boolean {
  return /<[^>]+>/.test(value ?? '');
}

function stripHtml(input: string): string {
  return input.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitGuestNames(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function splitAnnouncementTimeEntries(value: string | null | undefined): string[] {
  if (!value) return [];
  return value
    .split(/\s*\|\s*|\n+/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function formatSimpleTimeForDisplay(value: string): string {
  const plain = value.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (plain) return `${plain[1].padStart(2, '0')}:${plain[2]}`;

  const range = value.match(/^(.*?)\s*[-\u2013]\s*(.*?)$/);
  if (range) {
    const start = formatSimpleTimeForDisplay(range[1].trim());
    const end = formatSimpleTimeForDisplay(range[2].trim());
    return `${start} – ${end}`;
  }

  return value;
}

function getAnnouncementType(announcement: AnnouncementRow): string {
  const value = asTrimmed(announcement.type ?? announcement.category);
  // The portal calls it "Jumuah"; the app says "Jummah" everywhere.
  return value === 'Jumuah' ? 'Jummah' : value || 'General';
}

function isEventTaggedAnnouncement(announcement: AnnouncementRow): boolean {
  if (announcement.tag) return true;
  const typeValue = getAnnouncementType(announcement).toLowerCase();
  return typeValue === 'event';
}

function getAnnouncementTitle(announcement: AnnouncementRow, languageMode: LanguageMode): string {
  if (languageMode === 'ur') {
    return asTrimmed(announcement.urdu_title) || announcement.title;
  }
  return announcement.title;
}

function getAnnouncementPlain(announcement: AnnouncementRow, languageMode: LanguageMode): string {
  if (languageMode === 'ur') {
    const urduBody = asTrimmed(announcement.urdu_body);
    return containsHtml(urduBody) ? stripHtml(urduBody) : urduBody;
  }

  const englishBody = asTrimmed(announcement.body_plain ?? announcement.body_html ?? announcement.body);
  return containsHtml(englishBody) ? stripHtml(englishBody) : englishBody;
}

function getAnnouncementBodyHtml(announcement: AnnouncementRow, languageMode: LanguageMode): string | null {
  const source = languageMode === 'ur'
    ? asTrimmed(announcement.urdu_body)
    : asTrimmed(announcement.body_html ?? announcement.body);

  if (!source) return null;
  const html = containsHtml(source) ? source : `<p>${escapeHtml(source).replace(/\n/g, '<br />')}</p>`;
  return html.replace(/\*([^*<>\n]+)\*/g, '<strong>$1</strong>');
}

function formatAnnouncementDate(announcement: AnnouncementRow): string {
  const published = Date.parse(announcement.published_at || '');
  if (!Number.isFinite(published)) return 'Unknown date';
  return new Date(published).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function ensureExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const { nightMode } = useNightMode();
  const [refreshing, setRefreshing] = useState(false);

  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);
  const [loadingAnn, setLoadingAnn] = useState(false);
  const [lastFetched, setLastFetched] = useState<number>(0);
  const [annMeta, setAnnMeta] = useState<AnnouncementFetchMeta | null>(null);
  const [annNotice, setAnnNotice] = useState<string | null>(null);
  const [annError, setAnnError] = useState<string | null>(null);
  const [selectedType, setSelectedType] = useState('All');
  const [languageMode, setLanguageModeState] = useState<LanguageMode>('en');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<AnnouncementRow | null>(null);

  const setLanguageMode = useCallback((mode: LanguageMode) => {
    setLanguageModeState(mode);
    AsyncStorage.setItem(EVENTS_LANGUAGE_STORAGE_KEY, mode).catch(() => {
      // Persist failure should not block UX.
    });
  }, []);

  const lastFetchedRef = useRef(0);

  const loadAnnouncements = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && now - lastFetchedRef.current < 9_000) return;

    setLoadingAnn(true);

    try {
      const result = await fetchAnnouncementsWithMeta();

      setAnnouncements(result.rows);
      setAnnMeta(result.meta);
      setAnnNotice(result.meta.notice);
      setAnnError(result.meta.error);
      setLastFetched(result.meta.fetchedAt);
      lastFetchedRef.current = result.meta.fetchedAt;
    } catch {
      setAnnError('Refresh failed. Please retry.');
      setAnnNotice(null);
    } finally {
      setLoadingAnn(false);
    }
  }, []);

  const onPullRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadAnnouncements(true);
    } finally {
      setRefreshing(false);
    }
  }, [loadAnnouncements]);

  const handleOpenExternalLink = useCallback(async (url: string | null | undefined) => {
    const value = asTrimmed(url);
    if (!value) return;

    try {
      const normalized = ensureExternalUrl(value);
      await Linking.openURL(normalized);
    } catch {
      setAnnError('Unable to open link. Please retry.');
    }
  }, []);

  useEffect(() => {
    loadAnnouncements(true);
  }, [loadAnnouncements]);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(EVENTS_LANGUAGE_STORAGE_KEY)
      .then((stored) => {
        if (!mounted) return;
        if (stored === 'en' || stored === 'ur') {
          setLanguageModeState(stored);
        }
      })
      .catch(() => {
        // Ignore read failures and keep default.
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      loadAnnouncements();
    }, 10_000);
    return () => clearInterval(interval);
  }, [loadAnnouncements]);

  const typeOptions = useMemo(() => {
    const optionSet = new Set<string>(['All']);
    for (const event of MOCK_EVENTS) optionSet.add(getEventCategoryLabel(event.category));
    for (const ann of announcements) optionSet.add(getAnnouncementType(ann));
    return Array.from(optionSet);
  }, [announcements]);

  const filteredAnnouncements = useMemo(() => {
    if (selectedType === 'All') return announcements;
    return announcements.filter((ann) => getAnnouncementType(ann) === selectedType);
  }, [announcements, selectedType]);

  const sections = useMemo(() => {
    const current = filteredAnnouncements.filter((ann) => !isEarlier(ann));
    const pinned = current.filter((ann) => ann.pinned);
    const rest = current.filter((ann) => !ann.pinned);
    return [
      { title: 'Pinned', rows: pinned },
      { title: 'Events', rows: rest.filter(isEventTaggedAnnouncement) },
      { title: 'Announcements', rows: rest.filter((ann) => !isEventTaggedAnnouncement(ann)) },
      { title: 'Earlier notices', rows: filteredAnnouncements.filter(isEarlier) },
    ].filter((section) => section.rows.length > 0);
  }, [filteredAnnouncements]);

  const filteredEvents = useMemo(() => {
    if (selectedType === 'All') return MOCK_EVENTS;
    return MOCK_EVENTS.filter((event) => getEventCategoryLabel(event.category) === selectedType);
  }, [selectedType]);

  const night = nightMode;
  const bannerMessage = annError ?? annNotice;
  const updated = lastFetched
    ? `${annMeta?.fromCache ? 'Saved copy from' : 'Updated'} ${new Date(lastFetched).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : undefined;
  const empty = filteredAnnouncements.length === 0 && filteredEvents.length === 0;

  return (
    <View style={[styles.screen, night && styles.screenNight, { paddingTop: insets.top }]}>
      <ScreenHeader title="Events and announcements" night={night} />
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl onRefresh={onPullRefresh} refreshing={refreshing} tintColor={Colors.gold} />}
      >
        <Segments
          night={night}
          onChange={setLanguageMode}
          options={LANGUAGES}
          value={languageMode}
        />

        {typeOptions.length > 2 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.types} contentContainerStyle={styles.typesRow}>
            {typeOptions.map((type) => <Chip key={type} label={type} night={night} onPress={() => setSelectedType(type)} selected={selectedType === type} />)}
          </ScrollView>
        ) : null}

        {bannerMessage ? (
          <View style={[styles.banner, night && styles.cardNight, annError && (night ? styles.bannerErrorNight : styles.bannerError)]}>
            <Text style={[styles.bannerText, night && styles.textNight]}>{bannerMessage}</Text>
            <Pressable accessibilityRole="button" onPress={() => loadAnnouncements(true)} style={({ pressed }) => [styles.retry, night && styles.cardNight, pressed && styles.pressed]}>
              <Text style={[styles.retryText, night && styles.accentNight]}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {empty && loadingAnn ? (
          <View style={styles.message}>
            <ActivityIndicator color={night ? Night.accent : Colors.primary} />
            <Text style={[styles.messageText, night && styles.subNight]}>Loading the latest news…</Text>
          </View>
        ) : empty ? (
          <View style={styles.message}>
            <Text style={[styles.heading, night && styles.textNight]}>Nothing to show yet</Text>
            <Text style={[styles.messageText, night && styles.subNight]}>Events and announcements from the masjid will appear here. Pull down to refresh.</Text>
          </View>
        ) : (
          <>
            {sections.map((section) => (
              <View key={section.title} style={styles.section}>
                <Text accessibilityRole="header" style={[styles.heading, night && styles.textNight]}>{section.title}</Text>
                {section.rows.map((ann) => (
                  <LiveAnnouncementCard key={ann.id} announcement={ann} languageMode={languageMode} night={night} onPress={() => setSelectedAnnouncement(ann)} />
                ))}
              </View>
            ))}
            {filteredEvents.length > 0 ? (
              <View style={styles.section}>
                <Text accessibilityRole="header" style={[styles.heading, night && styles.textNight]}>Upcoming events</Text>
                {filteredEvents.map((event) => <EventCard key={event.id} event={event} night={night} />)}
              </View>
            ) : null}
            {updated ? <Text style={[styles.updated, night && styles.subNight]}>{updated}</Text> : null}
          </>
        )}
      </ScrollView>

      <AnnouncementDetailModal
        announcement={selectedAnnouncement}
        languageMode={languageMode}
        night={night}
        onChangeLanguage={setLanguageMode}
        onClose={() => setSelectedAnnouncement(null)}
        onOpenLink={handleOpenExternalLink}
        visible={!!selectedAnnouncement}
      />
    </View>
  );
}

function Fact({ icon: Icon, night, children, urdu }: { icon: typeof Clock; night: boolean; children: React.ReactNode; urdu?: boolean }) {
  return (
    <View style={styles.fact}>
      <Icon color={night ? Night.gold : Colors.gold} size={18} strokeWidth={1.75} />
      <Text style={[styles.factText, night && styles.textNight, urdu && styles.urdu]}>{children}</Text>
    </View>
  );
}

function EventCard({ event, night }: { event: MasjidEvent; night: boolean }) {
  return (
    <View style={[styles.card, night && styles.cardNight]}>
      <View style={styles.cardBody}>
        <Text style={[styles.kind, night && styles.goldNight]}>{getEventCategoryLabel(event.category)}</Text>
        <Text style={[styles.title, night && styles.textNight]}>{event.title}</Text>
        <Text style={[styles.preview, night && styles.subNight]}>{event.description}</Text>
        {event.speaker ? <Fact icon={UserRound} night={night}>{event.speaker}</Fact> : null}
        <Fact icon={CalendarDays} night={night}>{`${event.date}, ${event.time}`}</Fact>
      </View>
    </View>
  );
}

function LiveAnnouncementCard({ announcement, night, languageMode, onPress }: {
  announcement: AnnouncementRow; night: boolean; languageMode: LanguageMode; onPress: () => void;
}) {
  const urdu = languageMode === 'ur';
  const guests = splitGuestNames(urdu ? (announcement.urdu_lead_names ?? announcement.lead_names) : announcement.lead_names).join(', ');
  const times = splitAnnouncementTimeEntries(announcement.start_time).map(formatSimpleTimeForDisplay);
  const kind = getAnnouncementType(announcement);
  const body = getAnnouncementPlain(announcement, languageMode);

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.card, night && styles.cardNight, announcement.pinned && styles.pinned, pressed && styles.pressed]}>
      {announcement.image_url ? <Image contentFit="cover" source={{ uri: announcement.image_url }} style={styles.cardImage} transition={160} /> : null}
      <View style={styles.cardBody}>
        <Text style={[styles.kind, night && styles.goldNight, kind === 'Urgent' && (night ? styles.urgentNight : styles.urgent)]}>{kind}</Text>
        <Text style={[styles.title, night && styles.textNight, urdu && styles.urduTitle]}>{getAnnouncementTitle(announcement, languageMode)}</Text>
        {body ? (
          <Text numberOfLines={3} style={[styles.preview, night && styles.subNight, urdu && styles.urdu]}>
            {boldParts(body).map((part, index) => <Text key={index} style={part.bold && !urdu ? styles.bold : undefined}>{part.text}</Text>)}
          </Text>
        ) : null}
        {guests ? <Fact icon={UserRound} night={night} urdu={urdu}>{guests}</Fact> : null}
        {times.length > 0 ? <Fact icon={Clock} night={night}>{times.join(', ')}</Fact> : null}
        <View style={styles.cardFoot}>
          <Text style={[styles.posted, night && styles.subNight]}>{`Posted ${formatAnnouncementDate(announcement)}`}</Text>
          <ChevronRight color={night ? Night.accent : Colors.forest} size={20} strokeWidth={1.75} />
        </View>
      </View>
    </Pressable>
  );
}

function AnnouncementDetailModal({ visible, announcement, night, languageMode, onChangeLanguage, onClose, onOpenLink }: {
  visible: boolean; announcement: AnnouncementRow | null; night: boolean; languageMode: LanguageMode;
  onChangeLanguage: (mode: LanguageMode) => void; onClose: () => void; onOpenLink: (url: string | null | undefined) => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  if (!announcement) return null;

  const urdu = languageMode === 'ur';
  const bodyHtml = getAnnouncementBodyHtml(announcement, languageMode);
  const times = splitAnnouncementTimeEntries(announcement.start_time).map(formatSimpleTimeForDisplay);
  const guests = splitGuestNames(urdu ? (announcement.urdu_lead_names ?? announcement.lead_names) : announcement.lead_names);
  const inUrdu = Boolean(urdu && bodyHtml);
  const strong = { fontFamily: inUrdu ? 'UrduNastaliqBold' : Fonts.semibold, fontWeight: 'normal' as const };

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <View style={styles.backdrop}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" onPress={onClose} style={{ height: insets.top + 36 }} />
        <View style={[styles.sheet, night && styles.screenNight]}>
          <View style={[styles.sheetHead, night && styles.lineNight]}>
            <View style={styles.fill}>
              <Text style={[styles.kind, night && styles.goldNight]}>{getAnnouncementType(announcement)}</Text>
              <Text accessibilityRole="header" style={[styles.sheetTitle, night && styles.textNight, urdu && styles.urduTitle]}>{getAnnouncementTitle(announcement, languageMode)}</Text>
              <Text style={[styles.posted, night && styles.subNight]}>{`Posted ${formatAnnouncementDate(announcement)}`}</Text>
            </View>
            <HeaderButton label="Close" night={night} onPress={onClose}><X color={night ? Night.text : Colors.forest} size={22} strokeWidth={1.75} /></HeaderButton>
          </View>
          <ScrollView contentContainerStyle={[styles.sheetBody, { paddingBottom: insets.bottom + 28 }]}>
            {announcement.image_url ? <Image contentFit="contain" source={{ uri: announcement.image_url }} style={styles.sheetImage} transition={180} /> : null}
            {asTrimmed(announcement.urdu_body) || asTrimmed(announcement.urdu_title) ? (
              <Segments night={night} onChange={onChangeLanguage} options={LANGUAGES} value={languageMode} />
            ) : null}
            {times.length > 0 ? <Fact icon={Clock} night={night}>{times.join('\n')}</Fact> : null}
            {guests.length > 0 ? <Fact icon={UserRound} night={night} urdu={urdu}>{guests.join(guests.length >= 3 ? '\n' : ', ')}</Fact> : null}
            {bodyHtml ? (
              <RenderHtml
                baseStyle={{
                  color: night ? Night.text : Colors.textPrimary, fontFamily: Fonts.regular, fontSize: 16.5, lineHeight: 26,
                  ...(inUrdu ? { writingDirection: 'rtl' as const, textAlign: 'right' as const, fontFamily: 'UrduNastaliq', fontSize: 19, lineHeight: 42 } : {}),
                }}
                contentWidth={Math.max(240, width - 32)}
                ignoredStyles={['color', 'backgroundColor', 'fontFamily', 'fontSize', 'lineHeight']}
                defaultTextProps={{ maxFontSizeMultiplier: 1.6 }}
                source={{ html: bodyHtml }}
                systemFonts={HTML_FONTS}
                tagsStyles={{
                  p: { marginTop: 0, marginBottom: 12 },
                  li: { marginBottom: 6 },
                  ul: { marginTop: 0, marginBottom: 12, paddingLeft: 18 },
                  ol: { marginTop: 0, marginBottom: 12, paddingLeft: 18 },
                  a: { color: night ? Night.accent : Colors.primary },
                  strong, b: strong,
                  em: { fontStyle: 'italic' },
                  h1: { marginTop: 0, marginBottom: 8, fontSize: 21, lineHeight: 29, ...strong },
                  h2: { marginTop: 0, marginBottom: 8, fontSize: 19, lineHeight: 27, ...strong },
                  h3: { marginTop: 0, marginBottom: 6, fontSize: 17.5, lineHeight: 25, ...strong },
                }}
              />
            ) : urdu ? <Text style={[styles.messageText, night && styles.subNight]}>This notice is only available in English.</Text> : null}
            {announcement.link_url ? (
              <Pressable accessibilityRole="link" onPress={() => onOpenLink(announcement.link_url)} style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
                <Text style={styles.linkText}>Open link</Text>
                <ExternalLink color="#ffffff" size={19} strokeWidth={1.75} />
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.65 },
  screen: { flex: 1, backgroundColor: Colors.background },
  screenNight: { backgroundColor: Night.bg },
  content: { gap: 14, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32 },
  textNight: { color: Night.text },
  subNight: { color: Night.textSub },
  goldNight: { color: Night.gold },
  accentNight: { color: Night.accent },
  lineNight: { borderBottomColor: Night.border },
  types: { marginHorizontal: -16 },
  typesRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  section: { gap: 10, marginTop: 6 },
  heading: { ...Typography.titleLarge, color: Colors.forest },
  banner: { gap: 10, padding: 14, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface },
  bannerError: { borderColor: '#dd9288', backgroundColor: Colors.errorSoft },
  bannerErrorNight: { borderColor: '#7d463e' },
  bannerText: { color: Colors.textPrimary, fontSize: 15.5, lineHeight: 22 },
  retry: { minHeight: 44, justifyContent: 'center', borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.borderStrong, backgroundColor: Colors.surface },
  retryText: { fontFamily: Fonts.semibold, color: Colors.forest, fontSize: 15.5, lineHeight: 21, textAlign: 'center' },
  message: { alignItems: 'stretch', gap: 10, paddingVertical: 48 },
  messageText: { color: Colors.textSecondary, fontSize: 16, lineHeight: 23, textAlign: 'center' },
  updated: { color: Colors.textSecondary, fontSize: 14, lineHeight: 19, textAlign: 'center', marginTop: 6 },
  card: { borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, overflow: 'hidden' },
  cardNight: { backgroundColor: Night.surfaceAlt, borderColor: Night.borderStrong },
  pinned: { borderColor: Colors.gold },
  cardImage: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.band },
  cardBody: { gap: 5, padding: 16, paddingBottom: 12 },
  kind: { fontFamily: Fonts.semibold, color: Colors.goldInk, fontSize: 14, lineHeight: 19 },
  urgent: { color: Colors.error },
  urgentNight: { color: '#eba79e' },
  title: { fontFamily: Fonts.semibold, color: Colors.textPrimary, fontSize: 18.5, lineHeight: 26 },
  preview: { color: Colors.textSecondary, fontSize: 15.5, lineHeight: 23 },
  bold: { fontFamily: Fonts.semibold },
  urduTitle: { fontFamily: 'UrduNastaliqBold', fontSize: 21, lineHeight: 46, writingDirection: 'rtl', textAlign: 'right' },
  urdu: { fontFamily: 'UrduNastaliq', fontSize: 17, lineHeight: 38, writingDirection: 'rtl', textAlign: 'right' },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 },
  factText: { flex: 1, fontFamily: Fonts.medium, color: Colors.textPrimary, fontSize: 15.5, lineHeight: 22, fontVariant: ['lining-nums', 'tabular-nums'] },
  cardFoot: { minHeight: 28, flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  posted: { flex: 1, color: Colors.textSecondary, fontSize: 14.5, lineHeight: 20 },
  backdrop: { flex: 1, backgroundColor: '#0c1f1a99' },
  sheet: { flex: 1, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: Colors.background, overflow: 'hidden' },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 16, borderBottomWidth: 1, borderBottomColor: Colors.border },
  sheetTitle: { fontFamily: Fonts.heading, color: Colors.forest, fontSize: 24, lineHeight: 33 },
  sheetBody: { gap: 14, padding: 16 },
  sheetImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: Radius.lg, backgroundColor: Colors.band },
  link: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: Radius.md, backgroundColor: Colors.primary },
  linkText: { fontFamily: Fonts.semibold, color: '#ffffff', fontSize: 16, lineHeight: 22 },
});
