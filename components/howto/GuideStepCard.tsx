import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/Text';
import { Radius } from '@/constants/theme';
import type { GuideBlock } from '@/howtoguides/types';
import { pickPalette } from './palette';
import { GuideBlockList } from './GuideBlockList';
import { hasArabic } from './arabic';
import { InlineArabicText } from './GuideBodyText';

type GuideLearningMode = 'default' | 'salah-pilot';

interface GuideStepCardProps {
  step: number;
  title: string;
  /** Typed blocks (preferred). */
  blocks?: GuideBlock[];
  /** Legacy freeform detail string; parsed automatically when blocks is absent. */
  detail?: string;
  /** Optional small footer note shown under the content (e.g. hadith reference). */
  note?: string;
  accentColor: string;
  isLast: boolean;
  nightMode: boolean;
  learningMode?: GuideLearningMode;
  /** Optional extra content (e.g. step image list) rendered below the blocks. */
  children?: React.ReactNode;
}

/**
 * Canonical step container.
 *
 * Handles:
 *   - numbered badge (red for "Warning: …" titles, guide-accent otherwise)
 *   - title (red for warning, theme text otherwise)
 *   - content via GuideBlockList
 *   - optional footer note band
 *   - bottom divider unless it's the last step in the section
 */
export function GuideStepCard({
  step,
  title,
  blocks,
  detail,
  note,
  accentColor,
  isLast,
  nightMode,
  learningMode = 'default',
  children,
}: GuideStepCardProps) {
  const P = pickPalette(nightMode);
  const isWarning = /^warning[:\s]/i.test(title);
  const hasArabicTitle = hasArabic(title);
  const warningColor = nightMode ? '#dd9288' : '#a33a2c';
  const effectiveAccent = isWarning ? warningColor : accentColor;

  return (
    <View
      style={[
        styles.row,
        { borderBottomColor: P.border },
        isLast && styles.rowLast,
      ]}
    >
      <View style={styles.headingRow}>
      <View style={[styles.stepNum, { backgroundColor: effectiveAccent }]}>
        <Text maxFontSizeMultiplier={1.2} style={[styles.stepNumText, nightMode && { color: '#0d1613' }]}>{step}</Text>
      </View>
        {hasArabicTitle ? (
          <InlineArabicText
            text={title}
            nightMode={nightMode}
            style={[
              styles.title,
              styles.titleArabic,
              { color: isWarning ? effectiveAccent : P.text },
            ]}
          />
        ) : (
          <Text
            style={[
              styles.title,
              { color: isWarning ? effectiveAccent : P.text },
            ]}
          >
            {title}
          </Text>
        )}
      </View>
        <View
          style={[
            styles.detailWrap,
            isWarning && {
              borderWidth: 1,
              borderRadius: Radius.sm,
              padding: 10,
              backgroundColor: nightMode ? 'rgba(221,146,136,0.12)' : '#f6e4de',
              borderColor: nightMode ? 'rgba(221,146,136,0.38)' : '#dd9288',
            },
          ]}
        >
          <GuideBlockList
            blocks={blocks}
            detail={detail}
            nightMode={nightMode}
            learningMode={learningMode}
          />
        </View>
        {note ? (
          <View
            style={[
              styles.noteBand,
              {
                borderLeftColor: effectiveAccent + '80',
                backgroundColor: P.bg,
              },
            ]}
          >
            <Text style={[styles.noteText, { color: effectiveAccent }]}>{note}</Text>
          </View>
        ) : null}
        {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  headingRow: { flexDirection: 'row', gap: 12 },
  rowLast: { borderBottomWidth: 0 },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  stepNumText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#ffffff',
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 24,
  },
  titleArabic: {
    fontFamily: 'UrduNastaliq',
    fontWeight: '400',
    writingDirection: 'rtl',
    textAlign: 'right',
    fontSize: 18,
    lineHeight: 40,
    letterSpacing: 0,
  },
  detailWrap: {
    gap: 8,
  },
  noteBand: {
    borderLeftWidth: 3,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 2,
  },
  noteText: {
    fontSize: 14.5,
    fontWeight: '500',
    lineHeight: 21,
  },
});

GuideStepCard.displayName = 'GuideStepCard';
