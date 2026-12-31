import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextStyle,
  TouchableOpacity,
  View,
} from 'react-native';
import { Photo } from '@/components/ui/Photo';
import { LinearGradient } from 'expo-linear-gradient';
import Moon from 'lucide-react-native/dist/esm/icons/moon';
import RefreshCw from 'lucide-react-native/dist/esm/icons/refresh-cw';
import Sun from 'lucide-react-native/dist/esm/icons/sun';
import { Segments } from '@/components/ui/Choice';
import { HeaderButton, ScreenHeader } from '@/components/ui/ScreenHeader';
import { Text } from '@/components/ui/Text';
import { useFocusEffect, useRouter } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Fonts, Night, Radius, Spacing } from '@/constants/theme';
import { NIGHT_PALETTE } from '@/constants/nightPalette';
import { useQaseedahNightMode } from '@/hooks/useQaseedahNightMode';
import { AdhkarRow, fetchQaseedahNaatEntries } from '@/services/contentService';

// Lightweight rich-text renderer. Supports markdown-ish tokens authored from
// the portal: **bold**, __underline__, and ==highlight==. Tokens may be
// nested in any order. Unknown text falls through as plain text.
type RichSpan = { text: string; bold?: boolean; underline?: boolean; highlight?: boolean };
function parseRichText(input: string): RichSpan[] {
  const spans: RichSpan[] = [];
  const stack: { bold: boolean; underline: boolean; highlight: boolean } = {
    bold: false,
    underline: false,
    highlight: false,
  };
  let buf = '';
  const flush = () => {
    if (!buf) return;
    spans.push({ text: buf, bold: stack.bold, underline: stack.underline, highlight: stack.highlight });
    buf = '';
  };
  let i = 0;
  while (i < input.length) {
    const two = input.slice(i, i + 2);
    if (two === '**') {
      flush();
      stack.bold = !stack.bold;
      i += 2;
      continue;
    }
    if (two === '__') {
      flush();
      stack.underline = !stack.underline;
      i += 2;
      continue;
    }
    if (two === '==') {
      flush();
      stack.highlight = !stack.highlight;
      i += 2;
      continue;
    }
    buf += input[i];
    i += 1;
  }
  flush();
  return spans;
}

function RichText({ value, baseStyle, dark }: { value: string; baseStyle: TextStyle; dark?: boolean }) {
  // Split on blank lines to create paragraphs; preserve internal line breaks.
  const paragraphs = value.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <View style={{ gap: 10 }}>
      {paragraphs.map((para, idx) => {
        const spans = parseRichText(para);
        return (
          <Text key={idx} style={baseStyle}>
            {spans.map((span, sIdx) => {
              const style: TextStyle = {};
              if (span.bold) style.fontWeight = '700';
              if (span.underline) style.textDecorationLine = 'underline';
              if (span.highlight) {
                style.backgroundColor = dark ? NIGHT_PALETTE.highlight : Colors.highlight;
                style.color = dark ? NIGHT_PALETTE.highlightInk : Colors.highlightInk;
              }
              return (
                <Text key={sIdx} style={style}>
                  {span.text}
                </Text>
              );
            })}
          </Text>
        );
      })}
    </View>
  );
}

type FilterMode = 'all' | 'qaseedah' | 'naat';

const GATES_BG = require('@/assets/images/background/gates.jpg');

function sortRows(rows: AdhkarRow[]): AdhkarRow[] {
  return [...rows].sort((a, b) => {
    const typeSort = (a.content_type ?? '').localeCompare(b.content_type ?? '');
    if (typeSort !== 0) return typeSort;

    const groupSort = (a.group_order ?? 0) - (b.group_order ?? 0);
    if (groupSort !== 0) return groupSort;

    const groupNameSort = (a.group_name ?? '').localeCompare(b.group_name ?? '', undefined, { sensitivity: 'base' });
    if (groupNameSort !== 0) return groupNameSort;

    const orderSort = (a.display_order ?? 0) - (b.display_order ?? 0);
    if (orderSort !== 0) return orderSort;

    const keyA = (a.title?.trim() || a.arabic_title?.trim() || '').toLocaleLowerCase();
    const keyB = (b.title?.trim() || b.arabic_title?.trim() || '').toLocaleLowerCase();
    return keyA.localeCompare(keyB, undefined, { sensitivity: 'base' });
  });
}

function entryTypeLabel(value: string | null | undefined): string {
  if (value === 'qaseedah') return 'Qaseedah';
  if (value === 'naat') return 'Naat';
  return 'Reading';
}

export default function QaseedahNaatScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { nightMode, toggleManual } = useQaseedahNightMode();
  const N = nightMode ? NIGHT_PALETTE : null;

  const [rows, setRows] = React.useState<AdhkarRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [filterMode, setFilterMode] = React.useState<FilterMode>('all');
  const [detailsFor, setDetailsFor] = React.useState<null | {
    name: string;
    description: string;
    tafsir: string;
  }>(null);
  const sized = React.useCallback((base: number) => base, []);

  const rowsEqual = React.useCallback((a: AdhkarRow[], b: AdhkarRow[]) => {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) {
        return false;
      }
    }
    return true;
  }, []);

  const applyRows = React.useCallback((nextRows: AdhkarRow[]) => {
    const sortedNext = sortRows(nextRows);
    setRows((prev) => (rowsEqual(prev, sortedNext) ? prev : sortedNext));
  }, [rowsEqual]);

  const loadData = React.useCallback(async (asRefresh = false, options?: { silent?: boolean }) => {
    if (asRefresh) {
      setRefreshing(true);
    } else if (!options?.silent) {
      setLoading(true);
    }

    try {
      // Always serve cache first to keep the list stable and responsive.
      const cachedOrLive = await fetchQaseedahNaatEntries();
      applyRows(cachedOrLive);

      if (asRefresh) {
        // On explicit refresh, revalidate in foreground and only apply true diffs.
        const revalidated = await fetchQaseedahNaatEntries({ forceRefresh: true });
        applyRows(revalidated);
      }

      setError(null);
    } catch {
      setError('Could not load qaseedahs and naats right now.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [applyRows]);

  useFocusEffect(
    React.useCallback(() => {
      void loadData(false, { silent: true });
    }, [loadData])
  );

  const qaseedahCount = React.useMemo(
    () => rows.filter((row) => row.content_type === 'qaseedah').length,
    [rows]
  );

  const naatCount = React.useMemo(
    () => rows.filter((row) => row.content_type === 'naat').length,
    [rows]
  );

  const filteredRows = React.useMemo(() => {
    if (filterMode === 'all') return rows;
    return rows.filter((row) => row.content_type === filterMode);
  }, [filterMode, rows]);

  const groupedRows = React.useMemo(() => {
    const grouped = new Map<string, AdhkarRow[]>();

    for (const row of filteredRows) {
      const key = `${row.content_type || 'qaseedah'}::${row.group_name || 'General'}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.push(row);
      } else {
        grouped.set(key, [row]);
      }
    }

    return Array.from(grouped.entries())
      .map(([key, sectionRows]) => {
        const lead = sectionRows[0];
        const groupOrder = sectionRows.reduce((min, row) => {
          const next = typeof row.group_order === 'number' ? row.group_order : 0;
          return Math.min(min, next);
        }, typeof lead.group_order === 'number' ? lead.group_order : 0);
        const minEntryOrder = sectionRows.reduce((min, row) => {
          const next = typeof row.display_order === 'number' ? row.display_order : 0;
          return Math.min(min, next);
        }, typeof lead.display_order === 'number' ? lead.display_order : 0);
        const description = (
          lead.group_description
          ?? sectionRows.find((row) => (row.group_description ?? '').trim())?.group_description
          ?? lead.description
          ?? sectionRows.find((row) => (row.description ?? '').trim())?.description
          ?? ''
        ).trim();
        const tafsir = (
          lead.tafsir
          ?? sectionRows.find((row) => (row.tafsir ?? '').trim())?.tafsir
          ?? ''
        ).trim();
        return {
          key,
          name: lead.group_name || 'General',
          type: lead.content_type,
          groupOrder,
          minEntryOrder,
          description,
          tafsir,
          rows: sectionRows,
        };
      })
      .sort((a, b) => {
        const typeSort = (a.type ?? '').localeCompare(b.type ?? '');
        if (typeSort !== 0) return typeSort;
        const groupOrderSort = a.groupOrder - b.groupOrder;
        if (groupOrderSort !== 0) return groupOrderSort;
        const entrySort = a.minEntryOrder - b.minEntryOrder;
        if (entrySort !== 0) return entrySort;
        return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
      });
  }, [filteredRows]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }, N && { backgroundColor: N.bg }]}>
      <ScreenHeader night={nightMode} title="Qaseedahs and naats">
        <HeaderButton label={nightMode ? 'Use day colours' : 'Use night colours'} night={nightMode} onPress={toggleManual}>
          {nightMode ? <Sun color={Night.text} size={21} strokeWidth={1.75} /> : <Moon color={Colors.forest} size={21} strokeWidth={1.75} />}
        </HeaderButton>
        <HeaderButton disabled={refreshing} label="Refresh" night={nightMode} onPress={() => { void loadData(true); }}>
          {refreshing ? <ActivityIndicator color={nightMode ? Night.accent : Colors.primary} size="small" /> : <RefreshCw color={nightMode ? Night.text : Colors.forest} size={20} strokeWidth={1.75} />}
        </HeaderButton>
      </ScreenHeader>
      <Photo source={GATES_BG} style={styles.bgWrap} imageStyle={styles.bgImage}>
        <LinearGradient
          colors={N ? ['#0d1613b3', '#0d1613e6'] : ['#12352f8c', '#12352fcc']}
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <ScrollView contentContainerStyle={styles.content}>
          <Segments
            night={nightMode}
            onChange={setFilterMode}
            options={[
              { value: 'all', label: `All ${rows.length}` },
              { value: 'qaseedah', label: `Qaseedah ${qaseedahCount}` },
              { value: 'naat', label: `Naat ${naatCount}` },
            ]}
            value={filterMode}
          />

        {loading ? (
          <View style={styles.skeletonWrap}>
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                style={[
                  styles.skeletonCard,
                  N && { backgroundColor: N.surfaceAlt, borderColor: N.border },
                ]}
              >
                <View
                  style={[
                    styles.skeletonLineWide,
                    N && { backgroundColor: N.border },
                  ]}
                />
                <View
                  style={[
                    styles.skeletonLineNarrow,
                    N && { backgroundColor: N.border },
                  ]}
                />
              </View>
            ))}
          </View>
        ) : error ? (
          <View style={[styles.messageCard, N && { backgroundColor: N.surfaceAlt, borderColor: N.border }]}> 
            <Text style={[styles.messageText, N && { color: N.textMuted }]}>{error}</Text>
          </View>
        ) : groupedRows.length === 0 ? (
          <View style={[styles.messageCard, N && { backgroundColor: N.surfaceAlt, borderColor: N.border }]}> 
            <Text style={[styles.messageText, N && { color: N.textMuted }]}>No entries found for this filter.</Text>
          </View>
        ) : (
          <View
            style={[
              styles.groupListContainer,
              N
                ? { backgroundColor: N.surfaceAlt, borderColor: N.border }
                : { backgroundColor: Colors.surface, borderColor: Colors.border },
            ]}
          >
            {groupedRows.map((section, index) => {
                            const typeInk = N ? Night.gold : Colors.goldInk;
              const titleInk = N ? N.text : Colors.textPrimary;
              const metaInk = N ? Night.textSub : Colors.textSecondary;
              const dividerColor = N ? Night.borderStrong : Colors.border;
              const countLabel = `${section.rows.length} ${section.rows.length === 1 ? 'entry' : 'entries'}`;

              return (
                <View
                  key={section.key}
                  style={[
                    styles.groupListRow,
                    index < groupedRows.length - 1 && { borderBottomWidth: 1, borderBottomColor: dividerColor },
                  ]}
                >
                  <TouchableOpacity
                    style={styles.groupHeader}
                    activeOpacity={0.82}
                    onPress={() => {
                      router.push({
                        pathname: '/(tabs)/qaseedah-group',
                        params: {
                          group: section.name,
                          type: section.type ?? 'qaseedah',
                        },
                      });
                    }}
                  >

                    <View style={styles.groupTitleWrap}>
                      <View style={styles.groupMetaRow}>
                        <Text style={[styles.groupMetaType, { color: typeInk }]} numberOfLines={1}>
                          {entryTypeLabel(section.type)}
                        </Text>
                        <Text style={[styles.groupMetaDot, { color: metaInk }]}>•</Text>
                        <Text style={[styles.groupMetaCount, { color: metaInk }]} numberOfLines={1}>
                          {countLabel}
                        </Text>
                      </View>

                      <Text style={[styles.groupTitle, { fontSize: sized(18), lineHeight: sized(26), color: titleInk }]}>
                        {section.name}
                      </Text>
                    </View>

                    <MaterialIcons name="chevron-right" size={22} color={metaInk} />
                  </TouchableOpacity>

                  {section.description ? (
                    <TouchableOpacity
                      style={styles.groupInlineLink}
                      activeOpacity={0.72}
                      onPress={() => {
                        setDetailsFor({
                          name: section.name,
                          description: section.description,
                          tafsir: section.tafsir,
                        });
                      }}
                    >
                      <MaterialIcons name="menu-book" size={17} color={typeInk} />
                      <Text style={[styles.groupInlineLinkText, { color: typeInk }]}>
                        {section.tafsir ? 'Description and notes' : 'Description'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
        </ScrollView>
      </Photo>

      <Modal
        visible={!!detailsFor}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailsFor(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={styles.modalBackdropDismissArea} onPress={() => setDetailsFor(null)} />
          <View style={[styles.modalCard, N && { backgroundColor: N.surfaceElevated, borderColor: N.border }]}> 
            <View style={styles.modalHeader}>
              <Text style={[styles.modalOrnament, N && { color: N.gold }]}>۞</Text>
              <Text style={[styles.modalTitle, { fontSize: sized(21), lineHeight: sized(29) }, N && { color: N.text }]}>
                {detailsFor?.name ?? ''}
              </Text>
              <Text style={[styles.modalOrnament, N && { color: N.gold }]}>۞</Text>
            </View>
            <View style={[styles.modalDivider, N && { backgroundColor: N.goldHairline }]} />

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
            >
              {detailsFor?.description ? (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionLabel, { fontSize: sized(15) }, N && { color: N.goldInk }]}>Description</Text>
                  <RichText
                    value={detailsFor.description}
                    dark={!!N}
                    baseStyle={{
                      ...styles.modalBody,
                      fontSize: sized(16.5),
                      lineHeight: sized(26),
                      color: N ? N.text : Colors.textPrimary,
                    }}
                  />
                </View>
              ) : null}

              {detailsFor?.description && detailsFor?.tafsir ? (
                <View style={styles.modalSectionSeparator}>
                  <Text style={[styles.modalSeparatorOrnament, N && { color: N.gold }]}>﹏ ۞ ﹏</Text>
                </View>
              ) : null}

              {detailsFor?.tafsir ? (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionLabel, { fontSize: sized(15) }, N && { color: N.goldInk }]}>Notes</Text>
                  <RichText
                    value={detailsFor.tafsir}
                    dark={!!N}
                    baseStyle={{
                      ...styles.modalBody,
                      fontSize: sized(16.5),
                      lineHeight: sized(26),
                      color: N ? N.text : Colors.textPrimary,
                    }}
                  />
                </View>
              ) : null}
            </ScrollView>

            <View style={[styles.modalDivider, N && { backgroundColor: N.goldHairline }]} />
            <TouchableOpacity
              style={[styles.modalCloseBtn, N && { backgroundColor: N.goldSoft, borderColor: N.goldHairline }]}
              activeOpacity={0.85}
              onPress={() => setDetailsFor(null)}
            >
              <Text style={[styles.modalCloseText, { fontSize: sized(16) }, N && { color: N.goldInk }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  bgWrap: { flex: 1, overflow: 'hidden' },
  // The file has black bars above and below the picture; this crops past them.
  bgImage: { transform: [{ scale: 1.36 }] },
  content: { gap: 14, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 32 },
  skeletonWrap: {
    gap: Spacing.md,
  },
  skeletonCard: {
    borderWidth: 1,
    borderColor: 'rgba(31,104,82,0.22)',
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(255,255,255,0.97)',
    padding: Spacing.md,
    opacity: 0.65,
    gap: 10,
  },
  skeletonLineWide: {
    height: 12,
    borderRadius: 6,
    backgroundColor: Colors.border,
    width: '55%',
  },
  skeletonLineNarrow: {
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.border,
    width: '30%',
    opacity: 0.7,
  },
  messageCard: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
  },
  messageText: { fontSize: 16, lineHeight: 23, color: Colors.textSecondary },
  groupListContainer: {
    borderWidth: 1,
    borderColor: 'rgba(18,53,47,0.16)',
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  groupListRow: { paddingHorizontal: 16, paddingVertical: 6 },
  groupHeader: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  groupTitleWrap: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  groupMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  groupMetaType: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 19 },
  groupMetaDot: {
    fontSize: 13,
    lineHeight: 18,
  },
  groupMetaCount: { fontSize: 14, lineHeight: 19 },
  groupInlineLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: -6 },
  groupInlineLinkText: { fontFamily: Fonts.semibold, fontSize: 15, lineHeight: 21 },
  groupTitle: { fontFamily: Fonts.semibold, fontSize: 18, lineHeight: 26 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,22,19,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  modalBackdropDismissArea: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '82%',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.goldHairline,
    paddingTop: Spacing.md,
    paddingBottom: 10,
    paddingHorizontal: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingBottom: 8,
  },
  modalOrnament: {
    fontSize: 16,
    color: Colors.gold,
  },
  modalTitle: {
    flexShrink: 1,
    fontFamily: Fonts.heading,
    fontSize: 19,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  modalDivider: {
    height: 1,
    backgroundColor: Colors.goldHairline,
    marginVertical: 6,
  },
  modalScroll: {
    maxHeight: 460,
  },
  modalScrollContent: {
    paddingVertical: 8,
    gap: 14,
  },
  modalSection: {
    gap: 6,
  },
  modalSectionLabel: { fontFamily: Fonts.semibold, color: Colors.goldInk },
  modalBody: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    lineHeight: 24,
    color: Colors.textPrimary,
    textAlign: 'left',
  },
  modalSectionSeparator: {
    alignItems: 'center',
    paddingVertical: 2,
  },
  modalSeparatorOrnament: {
    fontSize: 14.5,
    color: Colors.gold,
  },
  modalCloseBtn: {
    minHeight: 44,
    justifyContent: 'center',
    marginTop: 6,
    alignSelf: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.goldHairline,
    backgroundColor: Colors.goldSoft,
    paddingHorizontal: 22,
    paddingVertical: 8,
  },
  modalCloseText: {
    fontFamily: Fonts.semibold,
    fontSize: 14.5,
    fontWeight: '600',
    color: Colors.goldInk,
  },
});
