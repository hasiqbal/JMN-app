import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';

import { Colors, Fonts, Night, Radius, Spacing } from '@/constants/theme';
import type { NightPaletteType } from './types';

type Props = {
  chapter: string;
  chapterUrdu?: string;
  chapterArabic?: string;
  entryTitle: string;
  lineCount: number;
  contentType?: 'naat' | 'qaseedah';
  isOpen: boolean;
  onToggle: () => void;
  isPoem?: boolean;
  night: NightPaletteType | null;
};

export function ChapterIntro({ chapter, chapterUrdu, chapterArabic, entryTitle, lineCount, contentType = 'qaseedah', isOpen, onToggle, isPoem, night }: Props) {
  const isNaat = contentType === 'naat';
  const typeInk = night ? Night.gold : Colors.goldInk;
  const subtleText = night ? Night.textSub : Colors.textSecondary;
  const unitLabel = isPoem ? (lineCount === 1 ? 'verse' : 'verses') : (lineCount === 1 ? 'line' : 'verses');
  const normalizeLabel = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
  const showEntryTitleInMeta = normalizeLabel(chapter) !== normalizeLabel(entryTitle);
  const metaLabel = showEntryTitleInMeta ? entryTitle : '';
  if (!isPoem) {
    return (
      <TouchableOpacity
        style={[styles.pill, night && { backgroundColor: Colors.primary }]}
        activeOpacity={0.85}
        onPress={onToggle}
      >
        <View style={styles.pillSpacer} />
        <View style={styles.pillCenter}>
          <Text style={styles.pillTitle}>{chapter}</Text>
          {chapterArabic ? <Text style={styles.pillArabic}>{chapterArabic}</Text> : null}
          {chapterUrdu ? <Text style={styles.pillUrdu}>{chapterUrdu}</Text> : null}
          <Text style={styles.pillMeta}>{lineCount} {unitLabel}{metaLabel ? ` • ${metaLabel}` : ''}</Text>
        </View>
        <MaterialIcons name={isOpen ? 'expand-less' : 'chevron-right'} size={22} color="#ffffff" style={styles.pillIcon} />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      style={[
        styles.wrap,
        night && { backgroundColor: 'rgba(255,255,255,0.02)' },
      ]}
      activeOpacity={0.85}
      onPress={onToggle}
    >
      <View style={styles.rowMain}>

        <View style={styles.contentWrap}>
          <View style={styles.metaRow}>
            <Text style={[styles.metaType, { color: typeInk }]}>{isNaat ? 'Naat' : 'Qaseedah'}</Text>
            <Text style={[styles.metaDot, { color: subtleText }]}>•</Text>
            <Text style={[styles.metaCount, { color: subtleText }]}>{lineCount} {unitLabel}</Text>
          </View>

          <View style={styles.titleRow}>
            <Text style={[styles.chapter, night && { color: night.text }]}>{chapter}</Text>
            <MaterialIcons name={isOpen ? 'expand-less' : 'chevron-right'} size={22} color={subtleText} />
          </View>

          {chapterArabic ? (
            <Text style={[styles.chapterArabic, night && { color: night.text }]}>{chapterArabic}</Text>
          ) : null}
          {chapterUrdu ? (
            <Text style={[styles.chapterUrdu, night && { color: night.text }]}>{chapterUrdu}</Text>
          ) : null}

          {metaLabel ? <Text style={[styles.meta, { color: subtleText }]}>{metaLabel}</Text> : null}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.forest,
    borderRadius: Radius.md,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginVertical: 6,
    marginHorizontal: Spacing.md,
  },
  pillSpacer: { width: 22 },
  pillCenter: { flex: 1, gap: 2 },
  pillIcon: { width: 22 },
  pillTitle: { color: '#ffffff', fontSize: 18, lineHeight: 26, fontFamily: Fonts.semibold, textAlign: 'center' },
  pillArabic: { color: '#ffffff', fontFamily: 'IndopakNastaleeq', fontSize: 21, lineHeight: 44, writingDirection: 'rtl', textAlign: 'center' },
  pillUrdu: { color: '#ffffff', fontFamily: 'UrduNastaliq', fontSize: 19, lineHeight: 42, writingDirection: 'rtl', textAlign: 'center' },
  pillMeta: { color: '#d6e2dc', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  wrap: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  rowMain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  contentWrap: {
    flex: 1,
    gap: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  metaType: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 19 },
  metaDot: {
    fontSize: 14.5,
    lineHeight: 21,
  },
  metaCount: { fontSize: 14, lineHeight: 19 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  chapter: { flex: 1, fontFamily: Fonts.semibold, fontSize: 19, lineHeight: 27, color: Colors.textPrimary },
  chapterUrdu: { fontFamily: 'UrduNastaliq', fontSize: 20, lineHeight: 44, color: Colors.textPrimary, writingDirection: 'rtl', textAlign: 'right' },
  chapterArabic: { fontFamily: 'IndopakNastaleeq', fontSize: 22, lineHeight: 46, color: Colors.textPrimary, writingDirection: 'rtl', textAlign: 'right' },
  meta: {
    fontSize: 13,
    color: Colors.textSubtle,
    fontWeight: '500',
    marginTop: 2,
  },
});
