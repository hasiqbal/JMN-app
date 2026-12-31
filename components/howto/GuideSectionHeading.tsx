import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text } from '@/components/ui/Text';
import { MaterialIcons } from '@expo/vector-icons';
import { Radius } from '@/constants/theme';
import { pickPalette } from './palette';
import { hasArabic } from './arabic';
import { InlineArabicText } from './GuideBodyText';

interface GuideSectionHeadingProps {
  heading: string;
  accentColor: string;
  expanded: boolean;
  onToggle: () => void;
  nightMode: boolean;
}

/**
 * Reusable section heading used to group steps inside a guide.
 * Consistent uppercase-ish look, bullet accent, and expand/collapse affordance.
 */
export function GuideSectionHeading({
  heading,
  accentColor,
  expanded,
  onToggle,
  nightMode,
}: GuideSectionHeadingProps) {
  const P = pickPalette(nightMode);
  const hasArabicHeading = hasArabic(heading);

  return (
    <TouchableOpacity
      style={[
        styles.header,
        { backgroundColor: P.surfaceAlt },
      ]}
      onPress={onToggle}
      activeOpacity={0.8}
    >
      <View style={[styles.bullet, { backgroundColor: accentColor }]} />
      {hasArabicHeading ? (
        <InlineArabicText
          text={heading}
          nightMode={nightMode}
          style={[styles.title, styles.titleArabic, { color: P.text }]}
        />
      ) : (
        <Text style={[styles.title, { color: P.text }]}>{heading}</Text>
      )}
      <MaterialIcons
        name={expanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
        size={22}
        color={P.textMuted}
      />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
  },
  bullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    flex: 1,
    fontSize: 16.5,
    lineHeight: 23,
    fontWeight: '600',
  },
  titleArabic: {
    fontFamily: 'UrduNastaliq',
    fontWeight: '400',
    writingDirection: 'rtl',
    textAlign: 'right',
    letterSpacing: 0,
    fontSize: 18,
    lineHeight: 40,
  },
});

GuideSectionHeading.displayName = 'GuideSectionHeading';
